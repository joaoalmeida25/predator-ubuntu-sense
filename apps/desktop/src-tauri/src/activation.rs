//! Per-session activation only. Neither a keyboard reader nor a command server.
//! GNOME owns the accelerator. The secondary process can only request focus.
use predator_core::{
    domain::{gate::Gates, hotkey::Debouncer},
    process::{installed, run},
};
use std::{
    collections::HashMap,
    fs::{self, DirBuilder, File},
    io,
    os::unix::{
        fs::{DirBuilderExt, FileTypeExt, MetadataExt},
        net::UnixDatagram,
    },
    path::Path,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager};

const FOCUS: &[u8] = b"sense-focus-v1";
const LOGINCTL: &str = "/usr/bin/loginctl";

fn active_session(text: &str, uid: u32) -> Option<String> {
    if uid == 0 {
        return None;
    }
    let mut fields = HashMap::new();
    for line in text.lines() {
        let (k, v) = line.split_once('=')?;
        if fields.insert(k, v).is_some() {
            return None;
        }
    }
    for (key, value) in [
        ("Active", "yes"),
        ("Remote", "no"),
        ("LockedHint", "no"),
        ("Type", "wayland"),
        ("Class", "user"),
        ("Seat", "seat0"),
        ("State", "active"),
    ] {
        if fields.get(key).copied() != Some(value) {
            return None;
        }
    }
    let id = *fields.get("Id")?;
    (fields.get("User")?.parse::<u32>().ok()? == uid
        && (1..=24).contains(&id.len())
        && id.bytes().all(|b| b.is_ascii_alphanumeric()))
    .then(|| id.to_owned())
}

fn session(uid: u32) -> Option<String> {
    if !installed(LOGINCTL) || std::env::var("XDG_SESSION_TYPE").ok()? != "wayland" {
        return None;
    }
    let info = run(
        LOGINCTL,
        &[
            "show-session",
            "auto",
            "--no-pager",
            "--property=Id",
            "--property=User",
            "--property=Active",
            "--property=Remote",
            "--property=LockedHint",
            "--property=Type",
            "--property=Class",
            "--property=Seat",
            "--property=State",
        ],
        1,
    )
    .ok()?;
    let id = active_session(&info, uid)?;
    if let Some(expected) = std::env::var_os("XDG_SESSION_ID") {
        if expected != std::ffi::OsStr::new(&id) {
            return None;
        }
    }
    Some(id)
}

pub(crate) enum Activation {
    Regular,
    Exit,
    Primary(Instance),
}

pub(crate) struct Instance {
    _lock: File,
    socket: UnixDatagram,
    uid: u32,
    session: String,
}

fn private(path: &Path, uid: u32) -> io::Result<()> {
    let meta = fs::symlink_metadata(path)?;
    if meta.is_dir() && meta.uid() == uid && meta.mode() & 0o7777 == 0o700 {
        Ok(())
    } else {
        Err(io::ErrorKind::PermissionDenied.into())
    }
}

fn register(runtime: &Path, uid: u32, id: String) -> io::Result<Activation> {
    private(runtime, uid)?;
    let dir = runtime.join(format!("predator-sense-{id}"));
    match DirBuilder::new().mode(0o700).create(&dir) {
        Err(e) if e.kind() != io::ErrorKind::AlreadyExists => return Err(e),
        _ => {}
    }
    private(&dir, uid)?;
    let lock = File::open(&dir)?;
    let address = dir.join("focus");
    match lock.try_lock() {
        Ok(()) => {}
        Err(std::fs::TryLockError::WouldBlock) => {
            let socket = UnixDatagram::unbound()?;
            socket.set_write_timeout(Some(Duration::from_millis(100)))?;
            socket.send_to(FOCUS, &address)?;
            return Ok(Activation::Exit);
        }
        Err(std::fs::TryLockError::Error(e)) => return Err(e),
    }
    // Only the lock holder can retire its own stale socket after a crash.
    match fs::symlink_metadata(&address) {
        Ok(m) if m.file_type().is_socket() && m.uid() == uid => fs::remove_file(&address)?,
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        _ => return Err(io::ErrorKind::AlreadyExists.into()),
    }
    Ok(Activation::Primary(Instance {
        _lock: lock,
        socket: UnixDatagram::bind(address)?,
        uid,
        session: id,
    }))
}

pub(crate) fn prepare() -> Activation {
    let mut args = std::env::args_os().skip(1);
    let key = args.next().is_some_and(|s| s == "--sense-key");
    let fallback = if key {
        Activation::Exit
    } else {
        Activation::Regular
    };
    if !Gates::compiled().hotkeys {
        return fallback;
    }
    if key && args.next().is_some() {
        return Activation::Exit;
    }
    let Ok(meta) = fs::metadata("/proc/self") else {
        return fallback;
    };
    let uid = meta.uid();
    let Some(id) = session(uid) else {
        return fallback;
    };
    register(&Path::new("/run/user").join(uid.to_string()), uid, id).unwrap_or(Activation::Exit)
}

impl Instance {
    pub(crate) fn listen(self, app: AppHandle) {
        std::thread::spawn(move || {
            let mut data = [0u8; 32];
            let start = Instant::now();
            let mut debounce = Debouncer::default();
            while let Ok(n) = self.socket.recv(&mut data) {
                if &data[..n] != FOCUS
                    || !debounce.accept(start.elapsed())
                    || session(self.uid).as_ref() != Some(&self.session)
                {
                    continue;
                }
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }
            drop(self);
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_local_active_user_unlocked() {
        let ok="Id=4\nActive=yes\nRemote=no\nLockedHint=no\nType=wayland\nClass=user\nSeat=seat0\nState=active\nUser=1000";
        assert_eq!(active_session(ok, 1000).as_deref(), Some("4"));
        for bad in [
            "LockedHint=yes",
            "Active=no",
            "Remote=yes",
            "User=0",
            "User=1001",
            "State=closing",
            "Seat=seat1",
            "Class=greeter",
            "Id=../",
            "Type=x11",
        ] {
            let k = bad.split_once('=').unwrap().0;
            let old = ok.lines().find(|l| l.starts_with(k)).unwrap();
            assert!(active_session(&ok.replace(old, bad), 1000).is_none());
        }
        assert!(active_session(&format!("{ok}\nActive=yes"), 1000).is_none());
        assert!(active_session(&ok.replace("LockedHint=no\n", ""), 1000).is_none());
    }
    #[test]
    fn synthetic_second_activation_only_requests_focus() {
        let runtime = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        DirBuilder::new().mode(0o700).create(&runtime).unwrap();
        let uid = runtime.metadata().unwrap().uid();
        let bind = || register(&runtime, uid, "4".into()).unwrap();
        let Activation::Primary(first) = bind() else {
            panic!()
        };
        assert!(matches!(bind(), Activation::Exit));
        let mut buf = [0; 32];
        first.socket.set_nonblocking(true).unwrap();
        let n = first.socket.recv(&mut buf).unwrap();
        assert_eq!(&buf[..n], FOCUS);
        drop(first);
        assert!(matches!(bind(), Activation::Primary(_)));
        fs::remove_dir_all(runtime).unwrap();
    }
}
