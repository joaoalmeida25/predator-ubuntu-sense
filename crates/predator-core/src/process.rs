//! Bounded transport. No blocking capture threads or signals to unrelated descendants.
use anyhow::{bail, ensure, Context, Result};
use std::{
    fs,
    io::{self, Read, Write},
    os::{
        fd::{AsFd, OwnedFd},
        unix::{fs::MetadataExt, net::UnixStream},
    },
    path::Path,
    process::{Child, Command, ExitStatus, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

const OUTPUT_LIMIT: usize = 128 * 1024;
pub const AUTH_DENIED: &str = "AUTH_DENIED: Authorization cancelled or denied.";
pub const UNCERTAIN: &str = "MUTATION_UNCERTAIN:";
pub const HOLD: &str = "MUTATION_UNCERTAIN: Hardware outcome unresolved. Stop writes and request administrator review.";
pub const CONTRACT: &str = "predator-helper lifecycle-v2 desktop-session-v1";
pub const MARKER: &str = "--contract-v2";

pub fn uncertain(error: impl std::fmt::Display) -> anyhow::Error {
    anyhow::anyhow!("{HOLD} {error}")
}

pub fn trusted_dir(m: &fs::Metadata) -> bool {
    m.is_dir() && m.uid() == 0 && m.mode() & 0o022 == 0
}

/// Only for fixed installation paths in system-owned directories.
pub fn installed(path: &str) -> bool {
    let path = Path::new(path);
    path.is_absolute()
        && path.ancestors().all(|part| {
            fs::symlink_metadata(part).is_ok_and(|m| {
                if part == path {
                    m.is_file()
                        && m.nlink() == 1
                        && (path == Path::new("/usr/bin/pkexec") || m.mode() & 0o6000 == 0)
                        && m.uid() == 0
                        && m.mode() & 0o022 == 0
                        && m.mode() & 0o111 == 0o111
                } else {
                    trusted_dir(&m)
                }
            })
        })
}

// A connected socket on stdin is reserved for v2 writes. Authentication must use
// an external agent. The CLI relays both acknowledgments to the desktop when used.
pub const BEGIN: u8 = b'B';
pub const VERIFIED: u8 = b'V';

pub fn request_ack(phase: u8) -> Result<()> {
    exchange_ack(
        UnixStream::from(io::stdin().as_fd().try_clone_to_owned()?),
        phase,
    )
}

fn exchange_ack(socket: UnixStream, phase: u8) -> Result<()> {
    use std::os::unix::fs::FileTypeExt;
    let mut control = fs::File::from(OwnedFd::from(socket.try_clone()?));
    ensure!(
        control.metadata()?.file_type().is_socket(),
        "Missing control socket"
    );
    socket.set_nonblocking(true)?;
    control.write_all(&[phase])?;
    let deadline = Instant::now() + Duration::from_secs(2);
    let mut reply = [0];
    loop {
        match control.read_exact(&mut reply) {
            Ok(()) => break,
            Err(e) if e.kind() == io::ErrorKind::WouldBlock && Instant::now() < deadline => {
                thread::sleep(Duration::from_millis(5))
            }
            Err(e) => return Err(e.into()),
        }
    }
    ensure!(reply == [phase], "Caller did not acknowledge mutation");
    Ok(())
}

struct Capture {
    stream: UnixStream,
    bytes: Vec<u8>,
    eof: bool,
}

impl Capture {
    fn pair() -> io::Result<(Self, Stdio)> {
        let (stream, other) = UnixStream::pair()?;
        stream.set_nonblocking(true)?;
        Ok((
            Self {
                stream,
                bytes: vec![],
                eof: false,
            },
            OwnedFd::from(other).into(),
        ))
    }

    fn drain(&mut self) -> Result<()> {
        let mut buf = [0; 8192];
        while !self.eof {
            match self.stream.read(&mut buf) {
                Ok(0) => self.eof = true,
                Ok(n) => {
                    ensure!(
                        self.bytes.len() + n <= OUTPUT_LIMIT,
                        "Command output exceeds limit"
                    );
                    self.bytes.extend_from_slice(&buf[..n]);
                }
                Err(e) if e.kind() == io::ErrorKind::WouldBlock => break,
                Err(e) => return Err(e.into()),
            }
        }
        Ok(())
    }
}

#[derive(Default)]
struct Exchange {
    begun: bool,
    verified: bool,
}

impl Exchange {
    fn poll(&mut self, socket: &mut fs::File, relay: bool, deadline: Instant) -> Result<()> {
        let mut phase = [0];
        match socket.read(&mut phase) {
            Ok(0) => return Ok(()),
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => return Ok(()),
            Err(e) => return Err(e.into()),
            Ok(_) => {}
        }
        let expected = if self.begun { VERIFIED } else { BEGIN };
        ensure!(
            !self.verified && phase == [expected],
            "Unexpected mutation phase"
        );
        if relay {
            request_ack(expected)?;
        }
        // The upstream acknowledgment itself may have consumed the budget.
        ensure!(
            Instant::now() < deadline,
            "Mutation acknowledgment timed out"
        );
        socket.write_all(&phase)?;
        self.verified = self.begun;
        self.begun = true;
        Ok(())
    }
}

// A stuck direct child can outlive the cleanup budget. Keep its handle for
// nonblocking reaping on subsequent calls, without starting a waiter per call.
static UNREAPED: Mutex<Vec<Child>> = Mutex::new(Vec::new());

fn reap_previous() -> Result<()> {
    let mut pending = UNREAPED.lock().unwrap_or_else(|e| e.into_inner());
    pending.retain_mut(|child| !matches!(child.try_wait(), Ok(Some(_))));
    ensure!(pending.len() < 4, "Previous subprocesses have not exited");
    Ok(())
}

fn cleanup(mut child: Child) -> String {
    let kill = child.kill();
    let until = Instant::now() + Duration::from_millis(250);
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return format!("Direct child exited ({status})"),
            Ok(None) if Instant::now() < until => thread::sleep(Duration::from_millis(5)),
            result => {
                UNREAPED
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .push(child);
                return format!("Direct child exit unconfirmed (kill: {kill:?}, wait: {result:?})");
            }
        }
    }
}

/// Retire only this owned direct child. A stuck subprocess retains its handle
/// for bounded reaping on the next spawn.
pub fn retire(child: Child) {
    cleanup(child);
}

pub fn prepare_spawn() -> Result<()> {
    reap_previous()
}

pub fn run(program: &str, args: &[&str], seconds: u64) -> Result<String> {
    run_exact(program, args, seconds).map(|text| text.trim().to_owned())
}

/// Preserve framing for exact protocol responses.
pub fn run_exact(program: &str, args: &[&str], seconds: u64) -> Result<String> {
    execute(program, args, Duration::from_secs(seconds), None)
}

pub fn run_mutation(program: &str, args: &[&str], seconds: u64, relay: bool) -> Result<String> {
    execute(program, args, Duration::from_secs(seconds), Some(relay))
}

fn execute(program: &str, args: &[&str], limit: Duration, relay: Option<bool>) -> Result<String> {
    reap_previous()?;
    let deadline = Instant::now() + limit;
    let (mut stdout, out) = Capture::pair()?;
    let (mut stderr, err) = Capture::pair()?;
    let (control, input) = UnixStream::pair()?;
    control.set_nonblocking(true)?;
    let mut control = fs::File::from(OwnedFd::from(control));
    let mut command = Command::new(program);
    if matches!(
        program,
        "/usr/bin/nvidia-smi" | "/usr/bin/lsblk" | "/usr/bin/df" | "/usr/bin/loginctl"
    ) {
        command.env_clear();
    }
    let mut child = command
        .args(args)
        .env(
            "LC_ALL",
            if program == "/usr/bin/lsblk" {
                "C.UTF-8"
            } else {
                "C"
            },
        )
        .stdin(if relay.is_some() {
            Stdio::from(OwnedFd::from(input))
        } else {
            Stdio::null()
        })
        .stdout(out)
        .stderr(err)
        .spawn()
        .with_context(|| format!("Cannot start {program}"))?;
    // Command owns the configured Stdio handles even after spawn. Close
    // the parent's copies now so capture can observe EOF after child exit.
    drop(command);
    let mut exchange = Exchange::default();
    let mut status = None;
    let outcome = (|| -> Result<ExitStatus> {
        loop {
            if status.is_none() {
                status = child.try_wait()?;
            }
            stdout.drain()?;
            stderr.drain()?;
            if let Some(done) = status {
                if stdout.eof && stderr.eof {
                    return Ok(done);
                }
            }
            ensure!(
                Instant::now() < deadline,
                "{program} timed out waiting for exit or output"
            );
            if let (None, Some(forward)) = (status, relay) {
                exchange.poll(&mut control, forward, deadline)?;
            }
            thread::sleep(Duration::from_millis(5));
        }
    })();
    // A late helper cannot receive permission to start after this point.
    drop(control);
    let status = match outcome {
        Ok(status) => status,
        Err(e) => {
            let detail = if status.is_none() {
                cleanup(child)
            } else {
                "Direct child reaped".into()
            };
            let failure = format!("{e}. {detail}.");
            if exchange.begun {
                return Err(uncertain(failure));
            }
            bail!(failure);
        }
    };
    if !status.success() {
        let detail: String = String::from_utf8_lossy(&stderr.bytes)
            .trim()
            .chars()
            .take(512)
            .collect();
        if relay.is_some() {
            if detail.starts_with(UNCERTAIN) {
                bail!(detail);
            }
            // No post-BEGIN failure can authorize another step, even if
            // stderr is incomplete, prefixed by a launcher, or misleading.
            if exchange.begun || status.code() == Some(70) {
                return Err(uncertain(format!("{program} exited ({status}) {detail}")));
            }
            // pkexec returns 126 on cancellation or 127 on denial. Never
            // re-prompt for a later preset step. Post-BEGIN errors above win.
            if matches!(status.code(), Some(126 | 127)) {
                bail!(AUTH_DENIED);
            }
            if let Some(message) = detail.strip_prefix("REJECTED: ") {
                bail!("{message}");
            }
        }
        bail!("{program} failed ({status}) {detail}");
    }
    if relay.is_none() {
        return Ok(String::from_utf8(stdout.bytes)?);
    }
    let result = String::from_utf8(stdout.bytes).map(|s| s.trim().to_owned());
    if !exchange.verified || !result.as_ref().is_ok_and(|s| !s.is_empty()) {
        return Err(uncertain("Missing verified mutation confirmation."));
    }
    Ok(result?)
}

/// Keep the prefix at byte zero through both executable boundaries.
pub fn finish(result: Result<()>) -> std::process::ExitCode {
    if let Err(error) = result {
        let message = format!("{error:#}");
        if message.starts_with(UNCERTAIN) {
            eprintln!("{message}");
            return 70.into();
        }
        eprintln!("REJECTED: {message}");
        return std::process::ExitCode::FAILURE;
    }
    std::process::ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture(script: &str, limit: u64) -> Result<String> {
        execute(
            "/bin/sh",
            &["-c", script],
            Duration::from_millis(limit),
            Some(false),
        )
    }

    #[test]
    fn expired_phase_cannot_authorize_a_write() {
        let (child, parent) = UnixStream::pair().unwrap();
        let mut child = fs::File::from(OwnedFd::from(child));
        let mut control = fs::File::from(OwnedFd::from(parent));
        child.write_all(&[BEGIN]).unwrap();
        let mut state = Exchange::default();
        assert!(state.poll(&mut control, false, Instant::now()).is_err());
        assert!(!state.begun);
        drop(control);
        assert_eq!(child.read(&mut [0]).unwrap(), 0);
    }

    #[test]
    fn both_phases_require_a_live_caller() {
        let (child, parent) = UnixStream::pair().unwrap();
        let mut control = fs::File::from(OwnedFd::from(parent));
        let responder = thread::spawn(move || {
            let mut state = Exchange::default();
            state
                .poll(&mut control, false, Instant::now() + Duration::from_secs(2))
                .unwrap();
            state
                .poll(&mut control, false, Instant::now() + Duration::from_secs(2))
                .unwrap();
            assert!(state.begun && state.verified);
        });
        exchange_ack(child.try_clone().unwrap(), BEGIN).unwrap();
        exchange_ack(child, VERIFIED).unwrap();
        responder.join().unwrap();
        for phase in [BEGIN, VERIFIED] {
            let (child, parent) = UnixStream::pair().unwrap();
            drop(parent);
            assert!(exchange_ack(child, phase).is_err());
        }
    }

    #[test]
    fn handles_verified_and_rejected_results() {
        for script in ["exit 126", "exit 127"] {
            assert_eq!(fixture(script, 1000).unwrap_err().to_string(), AUTH_DENIED);
        }
        assert!(fixture(
            "printf B >&0; dd bs=1 count=1 2>/dev/null >/dev/null; exit 126",
            1000
        )
        .unwrap_err()
        .to_string()
        .starts_with(UNCERTAIN));
        let script = r#"printf B >&0; dd bs=1 count=1 2>/dev/null >/dev/null; echo confirmed; printf V >&0; dd bs=1 count=1 2>/dev/null >/dev/null"#;
        assert_eq!(fixture(script, 1000).unwrap(), "confirmed");
        assert_eq!(
            fixture("echo 'REJECTED: declined' >&2; exit 1", 1000)
                .unwrap_err()
                .to_string(),
            "declined"
        );
        assert!(
            fixture("echo 'MUTATION_UNCERTAIN: held' >&2; exit 70", 1000)
                .unwrap_err()
                .to_string()
                .starts_with(UNCERTAIN)
        );
        assert!(fixture("printf B >&0; dd bs=1 count=1 2>/dev/null >/dev/null; echo 'REJECTED: partial' >&2; exit 1", 1000)
            .unwrap_err().to_string().starts_with(UNCERTAIN));
        assert!(fixture("echo unverified", 1000)
            .unwrap_err()
            .to_string()
            .starts_with(UNCERTAIN));
    }

    #[test]
    fn deadlines_close_inherited_streams_and_reap_direct_child() {
        for script in [
            "printf B >&0; dd bs=1 count=1 2>/dev/null >/dev/null; exec sleep 2",
            "printf B >&0; dd bs=1 count=1 2>/dev/null >/dev/null; sleep 2 & exit 0",
        ] {
            let start = Instant::now();
            let error = fixture(script, 200).unwrap_err().to_string();
            assert!(
                error.starts_with(UNCERTAIN) && error.contains("timed out"),
                "{error}"
            );
            assert!(error.contains("Direct child exited") || error.contains("Direct child reaped"));
            assert!(start.elapsed() < Duration::from_secs(1));
        }
    }

    #[test]
    fn rejects_oversized_output() {
        let result = run("/bin/sh", &["-c", "printf %0140000d 0"], 2);
        assert!(result.unwrap_err().to_string().contains("exceeds limit"));
    }
}
