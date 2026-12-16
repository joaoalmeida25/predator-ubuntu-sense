//! The same dedicated bus connection subscribes before discovery and reads
//! properties from the pinned logind owner. A synchronous reply is an ordering
//! barrier for earlier signals emitted by that owner. Never reconnect.
use super::{transport::Peer, TTL};
use anyhow::{ensure, Context, Result};
use dbus::{
    arg::PropMap,
    blocking::{stdintf::org_freedesktop_dbus::Properties, Connection},
    Message,
};
use std::time::{Duration, Instant};

const LOGIN: &str = "org.freedesktop.login1";
const MANAGER: &str = "org.freedesktop.login1.Manager";
const SESSION: &str = "org.freedesktop.login1.Session";
const USER: &str = "org.freedesktop.login1.User";
const SEAT: &str = "org.freedesktop.login1.Seat";
const SEAT0: &str = "/org/freedesktop/login1/seat/seat0";
const NO_SESSION: &str = "org.freedesktop.login1.NoSessionForPID";
const ROOT: &str = "/org/freedesktop/login1";
const BUS: &str = "org.freedesktop.DBus";
const WAIT: Duration = Duration::from_millis(750);

pub struct Monitor {
    bus: Connection,
    owner: String,
    binding: Binding,
    desktop: Peer,
    cli: i32,
    expires: Instant,
    grant: Grant,
}

impl Monitor {
    pub fn subscribe(desktop: Peer, cli: i32) -> Result<Self> {
        // Ignore user-provided bus addresses, even in the unprivileged launcher.
        let bus = Connection::new_address("unix:path=/run/dbus/system_bus_socket")?;
        Self::subscribe_on(bus, desktop, cli)
    }
    fn subscribe_on(bus: Connection, desktop: Peer, cli: i32) -> Result<Self> {
        bus.add_match_no_cb("type='signal',sender='org.freedesktop.DBus',member='NameOwnerChanged',arg0='org.freedesktop.login1'")?;
        bus.add_match_no_cb("type='signal',sender='org.freedesktop.login1'")?;
        let (owner,): (String,) = bus
            .with_proxy(BUS, "/org/freedesktop/DBus", WAIT)
            .method_call(BUS, "GetNameOwner", (LOGIN,))?;
        let binding = bound_session(&bus, &owner, desktop, cli)?;
        let mut this = Self {
            bus,
            owner,
            binding,
            desktop,
            cli,
            expires: Instant::now() + TTL,
            grant: Grant::default(),
        };
        this.check()?;
        Ok(this)
    }

    fn drain(&self) -> Result<()> {
        self.bus
            .channel()
            .read_write(Some(Duration::ZERO))
            .map_err(|_| anyhow::anyhow!("Lost session monitor"))?;
        for _ in 0..128 {
            let Some(m) = self.bus.channel().pop_message() else {
                return Ok(());
            };
            if m.msg_type() == dbus::MessageType::Signal {
                signal(&self.owner, &self.binding, &m)?;
            }
        }
        anyhow::bail!("Session monitor overflow")
    }

    // Used while idle as well as on the dispatch path. Any failure poisons
    // this instance even if the bus later reports the original property values.
    pub fn poll(&mut self) -> Result<()> {
        self.validate(false)
    }
    pub fn check(&mut self) -> Result<()> {
        self.validate(true)
    }

    fn validate(&mut self, barrier: bool) -> Result<()> {
        self.grant.require_live(Instant::now(), self.expires)?;
        let result = self.observe(barrier);
        self.grant.record(result)?;
        self.grant.require_live(Instant::now(), self.expires)
    }

    fn observe(&self, barrier: bool) -> Result<()> {
        if barrier {
            ensure!(
                bound_session(&self.bus, &self.owner, self.desktop, self.cli)? == self.binding,
                "Session binding changed"
            );
            let session = self
                .bus
                .with_proxy(&self.owner, &self.binding.session, WAIT);
            let props = session.get_all(SESSION)?;
            properties(&props, self.desktop.uid)?;
            ensure!(
                props.get("Id").and_then(|v| v.0.as_str()) == Some(self.binding.id.as_str())
                    && props
                        .get("User")
                        .and_then(|v| v.0.as_static_inner(1))
                        .and_then(|v| v.as_str())
                        == Some(&*self.binding.user)
                    && props
                        .get("Seat")
                        .and_then(|v| v.0.as_static_inner(1))
                        .and_then(|v| v.as_str())
                        == Some(SEAT0),
                "Graphical session identity changed"
            );
            let manager = self.bus.with_proxy(&self.owner, ROOT, WAIT);
            let sleeping: bool = manager.get(MANAGER, "PreparingForSleep")?;
            ensure!(!sleeping, "Session suspending");
        }
        self.drain()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct Binding {
    id: String,
    session: dbus::Path<'static>,
    user: dbus::Path<'static>,
    user_manager_scope: bool,
}

type SessionRef = (String, dbus::Path<'static>);

fn resolve_binding(
    uid: u32,
    user_uid: u32,
    user: dbus::Path<'static>,
    display: SessionRef,
    active: SessionRef,
    desktop: Option<dbus::Path<'static>>,
    cli: Option<dbus::Path<'static>>,
) -> Result<Binding> {
    ensure!(
        uid != 0
            && uid == user_uid
            && !display.0.is_empty()
            && display.0.len() <= 24
            && display.0.bytes().all(|b| b.is_ascii_alphanumeric())
            && &*display.1 != "/"
            && display == active,
        "No matching active graphical display on seat0"
    );
    let user_manager_scope = match (desktop, cli) {
        (Some(a), Some(b)) if a == display.1 && b == display.1 => false,
        (None, None) => true,
        _ => anyhow::bail!("Launcher and desktop sessions differ"),
    };
    Ok(Binding {
        id: display.0,
        session: display.1,
        user,
        user_manager_scope,
    })
}

fn bound_session(bus: &Connection, owner: &str, desktop: Peer, cli: i32) -> Result<Binding> {
    let manager = bus.with_proxy(owner, ROOT, WAIT);
    let get_user = |pid| -> Result<dbus::Path<'static>> {
        let (path,) = manager.method_call(MANAGER, "GetUserByPID", (u32::try_from(pid)?,))?;
        Ok(path)
    };
    let user = get_user(desktop.pid)?;
    ensure!(
        get_user(cli)? == user && &*user != "/",
        "Launcher and desktop users differ"
    );
    let account = bus.with_proxy(owner, &user, WAIT);
    let uid: u32 = account.get(USER, "UID")?;
    let display: SessionRef = account.get(USER, "Display")?;
    let seat = bus.with_proxy(owner, SEAT0, WAIT);
    let active: SessionRef = seat.get(SEAT, "ActiveSession")?;
    // GNOME apps in app.slice have a logind user but not an individual
    // login session. Only this precise result allows the user-manager path.
    // A session-bound process may never substitute another display; errors,
    // mixed bindings, other users and seats fail closed. pkexec's fresh
    // administrator grant and the pinned installed process lineage are still
    // required independently of this mapping.
    let lookup = |pid| -> Result<Option<dbus::Path<'static>>> {
        let reply: Result<(dbus::Path<'static>,), dbus::Error> =
            manager.method_call(MANAGER, "GetSessionByPID", (u32::try_from(pid)?,));
        match reply {
            Ok((path,)) => Ok(Some(path)),
            Err(e) if e.name() == Some(NO_SESSION) => Ok(None),
            Err(e) => Err(e.into()),
        }
    };
    resolve_binding(
        desktop.uid,
        uid,
        user,
        display,
        active,
        lookup(desktop.pid)?,
        lookup(cli)?,
    )
}

fn signal(owner: &str, binding: &Binding, m: &Message) -> Result<()> {
    let session = &binding.session;
    let iface = m.interface().context("Unexpected bus message")?;
    let member = m.member().context("Missing signal member")?;
    if &*iface == BUS && &*member == "NameOwnerChanged" {
        let (name, _, _): (String, String, String) = m.read3()?;
        ensure!(name != LOGIN, "Session manager restarted");
        return Ok(());
    }
    ensure!(
        &*iface != "org.freedesktop.DBus.Local",
        "Session bus disconnected"
    );
    if m.sender().as_deref() != Some(owner) {
        return Ok(());
    }
    let path = m.path().context("Missing signal object")?;
    if &*iface == MANAGER {
        ensure!(
            &*member != "PrepareForSleep" && &*member != "PrepareForShutdown",
            "Session interrupted"
        );
        if &*member == "SessionRemoved" {
            let (_, removed): (String, dbus::Path) = m.read2()?;
            ensure!(removed != *session, "Session removed");
        }
        if &*member == "UserRemoved" {
            let (_, removed): (u32, dbus::Path) = m.read2()?;
            ensure!(removed != binding.user, "Session user removed");
        }
    }
    if &*path == SEAT0
        && &*iface == "org.freedesktop.DBus.Properties"
        && &*member == "PropertiesChanged"
    {
        let (target, changed, invalidated): (String, PropMap, Vec<String>) = m.read3()?;
        ensure!(
            target != "org.freedesktop.login1.Seat"
                || !changed
                    .keys()
                    .chain(&invalidated)
                    .any(|key| key == "ActiveSession"),
            "Active seat changed"
        );
    }
    if path == binding.user
        && &*iface == "org.freedesktop.DBus.Properties"
        && &*member == "PropertiesChanged"
    {
        let (target, changed, invalidated): (String, PropMap, Vec<String>) = m.read3()?;
        ensure!(
            target != USER
                || !changed
                    .keys()
                    .chain(&invalidated)
                    .any(|key| matches!(key.as_str(), "Display" | "UID" | "Sessions")),
            "Graphical user display changed"
        );
    }
    if path == *session {
        ensure!(
            !matches!((&*iface, &*member), (SESSION, "Lock" | "Unlock")),
            "Session lock transition"
        );
        if &*iface == "org.freedesktop.DBus.Properties" && &*member == "PropertiesChanged" {
            let (target, changed, invalidated): (String, PropMap, Vec<String>) = m.read3()?;
            let sensitive = |k: &String| {
                matches!(
                    k.as_str(),
                    "Active"
                        | "LockedHint"
                        | "State"
                        | "Seat"
                        | "Type"
                        | "Class"
                        | "Remote"
                        | "User"
                        | "Id"
                )
            };
            ensure!(
                target != SESSION || !changed.keys().chain(&invalidated).any(sensitive),
                "Session properties changed"
            );
        }
    }
    Ok(())
}

fn properties(props: &PropMap, uid: u32) -> Result<()> {
    let string = |key: &str| props.get(key).and_then(|v| v.0.as_str());
    let flag = |key: &str| props.get(key).and_then(|v| v.0.as_i64());
    let first = |key: &str| props.get(key).and_then(|v| v.0.as_static_inner(0));
    ensure!(
        string("Class") == Some("user")
            && string("Type") == Some("wayland")
            && string("State") == Some("active")
            && flag("Active") == Some(1)
            && flag("Remote") == Some(0)
            && flag("LockedHint") == Some(0)
            && first("User").and_then(|v| v.as_u64()) == Some(uid.into())
            && first("Seat").and_then(|v| v.as_str()) == Some("seat0"),
        "Active unlocked local Wayland session required"
    );
    Ok(())
}

#[derive(Default)]
struct Grant {
    revoked: bool,
}

impl Grant {
    fn require_live(&mut self, now: Instant, expires: Instant) -> Result<()> {
        self.revoked |= now >= expires;
        ensure!(!self.revoked, "Authorization expired");
        Ok(())
    }

    fn record(&mut self, result: Result<()>) -> Result<()> {
        if let Err(error) = result {
            self.revoked = true;
            return Err(error);
        }
        ensure!(!self.revoked, "Desktop authorization revoked");
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use dbus::arg::Variant;
    const OWNER: &str = ":1.7";
    const ID: &str = "/org/freedesktop/login1/session/_37";
    const ACCOUNT: &str = "/org/freedesktop/login1/user/_1234";

    #[test]
    fn gnome_user_manager_and_direct_session_binding_fail_closed() {
        let path = dbus::Path::new(ID).unwrap();
        let user = dbus::Path::new(ACCOUNT).unwrap();
        let display = ("7".to_string(), path.clone());
        let other = ("8".to_string(), dbus::Path::new("/other").unwrap());
        let empty = (String::new(), dbus::Path::new("/").unwrap());
        let resolve = |uid, active, a, b| {
            resolve_binding(1234, uid, user.clone(), display.clone(), active, a, b)
        };
        let direct = resolve(
            1234,
            display.clone(),
            Some(path.clone()),
            Some(path.clone()),
        )
        .unwrap();
        assert!(!direct.user_manager_scope);
        let managed = resolve(1234, display.clone(), None, None).unwrap();
        assert!(managed.user_manager_scope);
        assert_ne!(direct, managed);
        assert!(resolve(1235, display.clone(), None, None).is_err());
        assert!(resolve(1234, other.clone(), None, None).is_err());
        assert!(resolve(1234, empty, None, None).is_err());
        assert!(resolve(1234, display.clone(), Some(other.1.clone()), Some(other.1)).is_err());
        assert!(resolve(1234, display.clone(), Some(path), None).is_err());
    }
    fn signal_from(path: &str, iface: &str, member: &str) -> Message {
        let mut m = Message::new_signal(path, iface, member).unwrap();
        m.set_sender(Some(OWNER.into()));
        m
    }
    fn changed(prop: &str) -> Message {
        signal_from(ID, "org.freedesktop.DBus.Properties", "PropertiesChanged").append3(
            SESSION,
            PropMap::new(),
            vec![prop.to_string()],
        )
    }
    #[test]
    fn fake_logind_orders_events_and_never_revives() {
        let session = dbus::Path::new(ID).unwrap();
        let now = Instant::now();
        let binding = Binding {
            id: "7".into(),
            session: session.clone(),
            user: dbus::Path::new(ACCOUNT).unwrap(),
            user_manager_scope: true,
        };
        let observed = |m| signal(OWNER, &binding, &m);
        for event in [
            signal_from(ID, SESSION, "Lock"),
            changed("LockedHint"),
            changed("Active"),
            signal_from(ROOT, MANAGER, "SessionRemoved").append2("7", session.clone()),
            signal_from(ROOT, MANAGER, "PrepareForSleep").append1(true),
            signal_from(
                ACCOUNT,
                "org.freedesktop.DBus.Properties",
                "PropertiesChanged",
            )
            .append3(USER, PropMap::new(), vec!["Display".to_string()]),
            signal_from(
                SEAT0,
                "org.freedesktop.DBus.Properties",
                "PropertiesChanged",
            )
            .append3(SEAT, PropMap::new(), vec!["ActiveSession".to_string()]),
            signal_from(ROOT, MANAGER, "UserRemoved").append2(1234u32, binding.user.clone()),
            signal_from("/org/freedesktop/DBus", BUS, "NameOwnerChanged")
                .append3(LOGIN, OWNER, ":1.15"),
            signal_from(
                "/org/freedesktop/DBus/Local",
                "org.freedesktop.DBus.Local",
                "Disconnected",
            ),
        ] {
            let mut grant = Grant::default();
            grant.require_live(now, now + TTL).unwrap();
            grant
                .record(observed(signal_from("/other", SESSION, "Lock")))
                .unwrap();
            assert!(grant.record(observed(event)).is_err());
            // Queue an unlock and then a successful current-state reply.
            assert!(grant
                .record(observed(signal_from(ID, SESSION, "Unlock")))
                .is_err());
            assert!(grant.record(Ok(())).is_err());
            assert!(grant.require_live(now, now + TTL).is_err());
        }
        let mut grant = Grant::default();
        assert!(grant.require_live(now, now).is_err());
        assert!(grant.require_live(now, now + TTL).is_err());
    }

    // Real D-Bus transport, but a private bus with no activation directories.
    // Never subscribe to or invoke the host's logind in this test.
    #[test]
    fn private_bus_gnome_binding_and_queued_lock_revocation() {
        use dbus::channel::Sender;
        use std::{
            fs,
            os::unix::fs::DirBuilderExt,
            process::{Child, Command, Stdio},
            sync::{
                atomic::{AtomicBool, Ordering},
                mpsc, Arc,
            },
            thread,
        };

        struct PrivateBus {
            child: Child,
            dir: std::path::PathBuf,
        }
        impl Drop for PrivateBus {
            fn drop(&mut self) {
                let _ = self.child.kill();
                let _ = self.child.wait();
                let _ = fs::remove_dir_all(&self.dir);
            }
        }

        let dir =
            std::env::temp_dir().join(format!("predator-r7-private-bus-{}", std::process::id()));
        fs::DirBuilder::new().mode(0o700).create(&dir).unwrap();
        let address = format!("unix:path={}", dir.join("bus").display());
        let config = dir.join("bus.conf");
        fs::write(&config, format!(
            "<busconfig><type>session</type><listen>{address}</listen><auth>EXTERNAL</auth><policy context=\"default\"><allow send_destination=\"*\"/><allow receive_sender=\"*\"/><allow own=\"*\"/></policy></busconfig>"
        )).unwrap();
        let child = Command::new("/usr/bin/dbus-daemon")
            .arg(format!("--config-file={}", config.display()))
            .args(["--nofork", "--nopidfile"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::inherit())
            .spawn()
            .unwrap();
        let mut private = PrivateBus { child, dir };
        let deadline = Instant::now() + Duration::from_secs(3);
        while !private.dir.join("bus").exists() {
            assert!(private.child.try_wait().unwrap().is_none());
            assert!(Instant::now() < deadline, "Private test bus did not start");
            thread::sleep(Duration::from_millis(10));
        }

        let (ready_tx, ready_rx) = mpsc::sync_channel(1);
        let inject = Arc::new(AtomicBool::new(false));
        let server_inject = inject.clone();
        let server_addr = address.clone();
        let server = thread::spawn(move || {
            let bus = Connection::new_address(&server_addr).unwrap();
            bus.request_name(LOGIN, false, true, false).unwrap();
            ready_tx.send(()).unwrap();
            let path = dbus::Path::new(ID).unwrap();
            let account = dbus::Path::new(ACCOUNT).unwrap();
            loop {
                let message = match bus
                    .channel()
                    .blocking_pop_message(Duration::from_millis(100))
                {
                    Ok(Some(message)) => message,
                    Ok(None) => continue,
                    Err(_) => break,
                };
                if message.msg_type() != dbus::MessageType::MethodCall {
                    continue;
                }
                let member = message.member().unwrap().to_string();
                let object = message.path().unwrap().to_string();
                let response = match (object.as_str(), member.as_str()) {
                    (ROOT, "GetUserByPID") => message.method_return().append1(account.clone()),
                    (ROOT, "GetSessionByPID") => message.error(
                        &dbus::strings::ErrorName::new(NO_SESSION).unwrap(),
                        c"fixture user-manager process",
                    ),
                    (object, "Get") => {
                        let (iface, property): (String, String) = message.read2().unwrap();
                        match (object, iface.as_str(), property.as_str()) {
                            (ACCOUNT, USER, "UID") => {
                                message.method_return().append1(Variant(1234u32))
                            }
                            (ACCOUNT, USER, "Display") | (SEAT0, SEAT, "ActiveSession") => message
                                .method_return()
                                .append1(Variant(("7".to_string(), path.clone()))),
                            (ROOT, MANAGER, "PreparingForSleep") => {
                                message.method_return().append1(Variant(false))
                            }
                            _ => panic!("Unexpected fake property: {object} {iface} {property}"),
                        }
                    }
                    (ID, "GetAll") => {
                        let mut props = PropMap::new();
                        for (key, value) in [
                            ("Id", "7"),
                            ("Class", "user"),
                            ("State", "active"),
                            ("Type", "wayland"),
                        ] {
                            props.insert(key.into(), Variant(Box::new(value.to_string())));
                        }
                        for (key, value) in
                            [("Active", true), ("Remote", false), ("LockedHint", false)]
                        {
                            props.insert(key.into(), Variant(Box::new(value)));
                        }
                        props.insert("User".into(), Variant(Box::new((1234u32, account.clone()))));
                        props.insert(
                            "Seat".into(),
                            Variant(Box::new((
                                "seat0".to_string(),
                                dbus::Path::new(SEAT0).unwrap(),
                            ))),
                        );
                        if server_inject.swap(false, Ordering::SeqCst) {
                            // Both transitions arrive before an unlocked GetAll reply.
                            for event in ["Lock", "Unlock"] {
                                bus.send(Message::new_signal(ID, SESSION, event).unwrap())
                                    .unwrap();
                            }
                        }
                        message.method_return().append1(props)
                    }
                    _ => panic!("Unexpected fake method: {object} {member}"),
                };
                if bus.send(response).is_err() {
                    break;
                }
            }
        });
        ready_rx.recv_timeout(Duration::from_secs(3)).unwrap();
        let mut monitor = Monitor::subscribe_on(
            Connection::new_address(&address).unwrap(),
            Peer {
                pid: 200,
                uid: 1234,
            },
            201,
        )
        .unwrap();
        assert!(monitor.binding.user_manager_scope);
        monitor.check().unwrap();
        inject.store(true, Ordering::SeqCst);
        assert!(
            monitor.check().is_err(),
            "Queued lock must revoke even after unlock"
        );
        assert!(monitor.check().is_err(), "A revoked grant must not revive");
        drop(monitor);
        drop(private);
        server.join().unwrap();
    }

    #[test]
    fn get_all_decodes_real_dbus_types_and_rejects_missing_or_mismatched_identity() {
        let mut props = PropMap::new();
        let path = dbus::Path::new(ID).unwrap();
        for (k, v) in [("Class", "user"), ("State", "active"), ("Type", "wayland")] {
            props.insert(k.into(), Variant(Box::new(v.to_string())));
        }
        for (k, v) in [("Active", true), ("Remote", false), ("LockedHint", false)] {
            props.insert(k.into(), Variant(Box::new(v)));
        }
        props.insert(
            "Seat".into(),
            Variant(Box::new(("seat0".to_string(), path.clone()))),
        );
        props.insert("User".into(), Variant(Box::new((1234u32, path))));
        let encoded = Message::new_signal(ID, SESSION, "Fixture")
            .unwrap()
            .append1(props);
        let mut decoded: PropMap = encoded.read1().unwrap();
        properties(&decoded, 1234).unwrap();
        assert!(properties(&decoded, 1235).is_err());
        decoded.remove("LockedHint");
        assert!(properties(&decoded, 1234).is_err());
    }
}
