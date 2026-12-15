//! Per-user GUI launch and review reminders. There is deliberately no mutation
//! service in this module. A trigger can only produce text.
use super::{
    command_runner::{blocking, held},
    control::snapshot,
    presets::Preset,
    storage::{self, Document},
};
use predator_core::{
    domain::{
        automation::{decide, parse_prepare_for_sleep, Context, Decision, Trigger},
        gate::{Gates, GATED},
    },
    process::installed,
};
use serde::{Deserialize, Serialize};
use std::{
    io::{self, Read},
    os::{
        fd::OwnedFd,
        unix::{net::UnixStream, process::CommandExt},
    },
    process::{Child, Command, Stdio},
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::AppHandle;

#[derive(Clone, Default, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Review {
    login: bool,
    resume: bool,
    approved: Option<Preset>,
}

impl Document for Review {
    const FILE: &'static str = "session-review.json";

    fn validate(&self) -> Result<(), String> {
        match (&self.approved, self.login || self.resume) {
            (None, false) => Ok(()),
            (Some(p), true) => p.session_eligible(),
            _ => Err("Choose an eligible preset and at least one reminder.".into()),
        }
    }
}

#[derive(Default)]
struct Signals {
    line: Vec<u8>,
    overflow: bool,
    asleep: bool,
}

impl Signals {
    // Only newline-terminated records. Ignore the entire oversized record.
    fn push(&mut self, bytes: &[u8]) -> bool {
        let mut resumed = false;
        for &byte in bytes {
            if byte != b'\n' {
                if self.line.len() < 512 {
                    self.line.push(byte);
                } else {
                    self.overflow = true;
                }
                continue;
            }
            if !self.overflow {
                match std::str::from_utf8(&self.line)
                    .ok()
                    .and_then(parse_prepare_for_sleep)
                {
                    Some(true) => self.asleep = true,
                    Some(false) => resumed |= std::mem::take(&mut self.asleep),
                    None => {}
                }
            }
            self.line.clear();
            self.overflow = false;
        }
        resumed && !self.asleep
    }
}

struct Monitor {
    child: Child,
    output: UnixStream,
    signals: Signals,
    started: Instant,
}

const MAX_SESSION: u32 = 12 * 60 * 60;

impl Monitor {
    fn start() -> Result<Self, String> {
        let exe = "/usr/bin/gdbus";
        if !installed(exe) {
            return Err("Trusted gdbus unavailable. Resume monitoring is off.".into());
        }
        let (output, writer) = UnixStream::pair().map_err(|e| e.to_string())?;
        output.set_nonblocking(true).map_err(|e| e.to_string())?;
        let mut command = Command::new(exe);
        command
            .env_clear()
            .env("LC_ALL", "C")
            .args([
                "monitor",
                "--system",
                "--dest",
                "org.freedesktop.login1",
                "--object-path",
                "/org/freedesktop/login1",
            ])
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .stdout(Stdio::from(OwnedFd::from(writer)));
        // Bound lifetime even if the UI stops polling or the parent disappears.
        // SAFETY: alarm is async-signal-safe, takes seconds and survives exec.
        unsafe {
            unsafe extern "C" {
                fn alarm(seconds: u32) -> u32;
            }
            command.pre_exec(|| {
                alarm(MAX_SESSION);
                Ok(())
            });
        }
        let child = command
            .spawn()
            .map_err(|e| format!("Cannot monitor resume ({e})"))?;
        Ok(Self {
            child,
            output,
            signals: Signals::default(),
            started: Instant::now(),
        })
    }

    fn drain(&mut self) -> Result<bool, String> {
        if self.started.elapsed() >= Duration::from_secs(MAX_SESSION.into())
            || !matches!(self.child.try_wait(), Ok(None))
        {
            return Err(
                "Resume monitor stopped or expired. Reopen the app to start a new session.".into(),
            );
        }
        let mut buf = [0; 4096];
        let mut resumed = false;
        for _ in 0..8 {
            match self.output.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => resumed |= self.signals.push(&buf[..n]),
                Err(e) if e.kind() == io::ErrorKind::WouldBlock => {
                    return Ok(resumed && !self.signals.asleep)
                }
                Err(_) => break,
            }
        }
        Err("Resume signal stream closed or exceeded its limit. Monitoring stopped.".into())
    }
}

impl Drop for Monitor {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let until = Instant::now() + Duration::from_millis(250);
        while matches!(self.child.try_wait(), Ok(None)) && Instant::now() < until {
            std::thread::sleep(Duration::from_millis(5));
        }
    }
}

#[derive(Default)]
struct Session {
    login_consumed: bool,
    monitor: Option<Monitor>,
    error: Option<String>,
    review: Review,
    sequence: u64,
    notice: Option<String>,
}

impl Session {
    // Consume even when the first attempt cannot read the entry or approval.
    fn take_login(&mut self, args: impl Iterator<Item = std::ffi::OsString>) -> bool {
        !std::mem::replace(&mut self.login_consumed, true)
            && args.eq([std::ffi::OsString::from("--session-login")])
    }
}

static SESSION: Mutex<Option<Session>> = Mutex::new(None);

pub fn close() {
    SESSION.lock().unwrap_or_else(|e| e.into_inner()).take();
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionStatus {
    enabled: bool,
    review_enabled: bool,
    launch: bool,
    review: Review,
    watching: bool,
    error: Option<String>,
    notice: Option<String>,
    sequence: u64,
}

fn read_session(app: &AppHandle) -> Result<SessionStatus, String> {
    let gates = Gates::compiled();
    let mut guard = SESSION.lock().map_err(|_| "Session unavailable.")?;
    let state = guard.get_or_insert_with(Session::default);
    let login = state.take_login(std::env::args_os().skip(1));
    let entry = if gates.session {
        storage::autostart(app, None)
    } else {
        Ok(false)
    };
    let launch = matches!(entry, Ok(true));
    let review = if gates.reapply_available() {
        storage::load::<Review>(app).inspect_err(|_| {
            state.monitor = None;
            state.notice = None;
            state.error = Some("Reload session configuration before monitoring.".into());
        })?
    } else {
        Review::default()
    };
    let mut trigger = None;
    if review != state.review {
        state.monitor = None;
        state.notice = None;
        state.error = None;
        state.review = review.clone();
        if review.resume {
            match Monitor::start() {
                Ok(monitor) => state.monitor = Some(monitor),
                Err(e) => state.error = Some(e),
            }
        }
        if login && launch && review.login {
            trigger = Some(Trigger::Login);
        }
    }
    if let Some(monitor) = &mut state.monitor {
        match monitor.drain() {
            Ok(true) => trigger = Some(Trigger::Resume),
            Ok(false) => {}
            Err(e) => {
                state.monitor = None;
                state.error = Some(e);
            }
        }
    }
    if let (Some(event), Some(preset)) = (trigger, &review.approved) {
        let current = snapshot().ok();
        let ctx = Context {
            opted_in: match event {
                Trigger::Login => review.login,
                Trigger::Resume => review.resume,
                _ => false,
            },
            gate: gates.reapply_available(),
            hold: held() || current.as_ref().is_none_or(|s| s.runtime.mutation_hold),
            configuration: preset.verify(app).is_ok()
                && current.as_ref().is_some_and(|s| preset.supported(s)),
        };
        state.notice = match decide(event, ctx) {
            Decision::Ignore => None,
            Decision::Notify(reason) => Some(reason.into()),
            Decision::Reapply => Some(format!(
                "{event:?} · No changes made. Review “{}” in Presets and apply explicitly if still appropriate.",
                preset.name()
            )),
        };
        state.sequence += 1;
    }
    Ok(SessionStatus {
        enabled: gates.session,
        review_enabled: gates.reapply_available(),
        launch,
        review,
        watching: state.monitor.is_some(),
        error: entry.err().or_else(|| state.error.clone()),
        notice: state.notice.clone(),
        sequence: state.sequence,
    })
}

#[tauri::command]
pub async fn get_session_status(app: AppHandle) -> Result<SessionStatus, String> {
    blocking(move || read_session(&app)).await
}

#[tauri::command]
pub async fn set_login_launch(app: AppHandle, enabled: bool) -> Result<SessionStatus, String> {
    if !Gates::compiled().session {
        return Err(GATED.into());
    }
    blocking(move || {
        if enabled && !installed("/usr/bin/predator-ubuntu-sense-desktop") {
            return Err("Install a trusted desktop build before enabling login launch.".into());
        }
        storage::autostart(&app, Some(enabled))?;
        read_session(&app)
    })
    .await
}

#[tauri::command]
pub async fn save_session_review(
    app: AppHandle,
    review: Review,
    expected: Review,
) -> Result<SessionStatus, String> {
    if !Gates::compiled().reapply_available() {
        return Err(GATED.into());
    }
    review.validate()?;
    blocking(move || {
        if let Some(preset) = &review.approved {
            preset.verify(&app)?;
            let current = snapshot()?;
            if current.runtime.mutation_hold || !preset.supported(&current) {
                return Err("Approval requires available settings and no hardware hold.".into());
            }
        }
        storage::update(&app, |current: &mut Review| {
            if *current != expected {
                return Err("Session choices changed. Reload and review.".into());
            }
            *current = review;
            Ok(())
        })?;
        read_session(&app)
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exact_pairs_only_and_duplicates_coalesce() {
        let mut signals = Signals::default();
        let sleep =
            b"/org/freedesktop/login1: org.freedesktop.login1.Manager.PrepareForSleep (true,)\n";
        let wake =
            b"/org/freedesktop/login1: org.freedesktop.login1.Manager.PrepareForSleep (false,)\n";
        assert!(!signals.push(wake));
        assert!(!signals.push(&[b'x'; 600]));
        assert!(!signals.push(sleep));
        assert!(!signals.push(wake));
        assert!(!signals.push(sleep));
        assert!(!signals.push(sleep));
        assert!(!signals.push(&wake[..20]));
        assert!(signals.push(&wake[20..]));
        assert!(!signals.push(wake));
    }

    #[test]
    fn exact_login_argument_is_consumed_once() {
        let mut session = Session::default();
        let args = || ["--session-login".into()].into_iter();
        assert!(session.take_login(args()));
        assert!(!session.take_login(args()));
        assert!(!Session::default().take_login(args().chain(args())));
        assert!(!Session::default().take_login(std::iter::empty()));
    }

    #[test]
    fn monitor_rejects_eof_and_expiry_with_bounded_cleanup() {
        for expired in [false, true] {
            let (output, writer) = UnixStream::pair().unwrap();
            output.set_nonblocking(true).unwrap();
            let mut monitor = Monitor {
                child: Command::new("/bin/sleep").arg("2").spawn().unwrap(),
                output,
                signals: Signals::default(),
                started: Instant::now(),
            };
            assert_eq!(monitor.drain(), Ok(false));
            if expired {
                monitor.started -= Duration::from_secs(MAX_SESSION.into());
            } else {
                drop(writer);
            }
            assert!(monitor.drain().is_err());
            let now = Instant::now();
            drop(monitor);
            assert!(now.elapsed() < Duration::from_secs(1));
        }
    }

    #[test]
    fn default_off_and_empty_approval_rejected() {
        let mut review = Review::default();
        assert!(review.validate().is_ok());
        review.resume = true;
        assert!(review.validate().is_err());
    }
}
