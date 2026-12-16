//! The helper is the only writer of this state. No environment or caller paths.
use crate::domain::recovery::{HoldStatus, UNKNOWN};
use crate::process::{trusted_dir, uncertain, HOLD, UNCERTAIN};
use anyhow::{ensure, Result};
use std::{
    fs::{self, File, Metadata, OpenOptions},
    io::{ErrorKind, Write},
    os::unix::fs::{MetadataExt, OpenOptionsExt},
    path::Path,
};

const STATE: &str = "/var/lib/predator-ubuntu-sense";
const PENDING: &str = "mutation.pending";

fn check_parents(dir: &Path) -> Result<()> {
    for ancestor in dir.ancestors().skip(1) {
        ensure!(
            trusted_dir(&fs::symlink_metadata(ancestor)?),
            "Untrusted helper state parent"
        );
    }
    Ok(())
}

fn check_pending(dir: &Path) -> Result<()> {
    match fs::symlink_metadata(dir.join(PENDING)) {
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
        Ok(_) => anyhow::bail!(HOLD),
        Err(e) => Err(uncertain(e)),
    }
}

fn stamp(m: &Metadata) -> (u64, u64, i64, i64) {
    (m.dev(), m.ino(), m.ctime(), m.ctime_nsec())
}

// Metadata only. The lock and marker contents remain private. A missing
// installation, changing directory or inaccessible path cannot attest clear.
fn probe(
    dir: &Path,
    owner: u32,
    inspect: impl FnOnce(&Path) -> std::io::Result<Metadata>,
) -> Result<HoldStatus> {
    let directory = fs::symlink_metadata(dir)?;
    ensure!(
        directory.is_dir() && directory.uid() == owner && directory.mode() & 0o7777 == 0o755,
        UNKNOWN
    );
    let private = dir.join("private");
    let lock = fs::symlink_metadata(&private)?;
    ensure!(
        lock.is_dir() && lock.uid() == owner && lock.mode() & 0o7777 == 0o700,
        UNKNOWN
    );
    let status = match inspect(&dir.join(PENDING)) {
        Ok(m)
            if m.is_file() && m.nlink() == 1 && m.uid() == owner && m.mode() & 0o7777 == 0o600 =>
        {
            HoldStatus::Held
        }
        Err(e) if e.kind() == ErrorKind::NotFound => HoldStatus::Clear,
        _ => HoldStatus::Unknown,
    };
    if status == HoldStatus::Clear {
        ensure!(
            matches!(fs::symlink_metadata(dir.join(PENDING)), Err(e) if e.kind()==ErrorKind::NotFound),
            UNKNOWN
        );
    }
    ensure!(
        stamp(&lock) == stamp(&fs::symlink_metadata(private)?)
            && stamp(&directory) == stamp(&fs::symlink_metadata(dir)?),
        UNKNOWN
    );
    Ok(status)
}

pub fn hold_status() -> HoldStatus {
    let dir = Path::new(STATE);
    check_parents(dir)
        .and_then(|_| probe(dir, 0, |p| fs::symlink_metadata(p)))
        .unwrap_or_default()
}

/// Scope text for an unknown status. Neither asserts that no earlier operation
/// exists: the status is unknown, so a previous request may still be unresolved.
/// Only the caller that has not reached the helper may say nothing was sent.
pub const UNKNOWN_BEFORE_HELPER: &str =
    "No request was sent to the privileged helper. An earlier operation may still be unresolved.";
pub const UNKNOWN_IN_HELPER: &str =
    "The helper refused before any hardware command in this invocation. An earlier operation may still be unresolved.";

fn evaluate(status: HoldStatus, unknown_scope: &str) -> Result<()> {
    match status {
        HoldStatus::Clear => Ok(()),
        HoldStatus::Held => anyhow::bail!(HOLD),
        // Keep the security prefix at byte zero so every client still latches.
        HoldStatus::Unknown => anyhow::bail!("{UNCERTAIN} {UNKNOWN} {unknown_scope}"),
    }
}

/// For the helper process, which has already been invoked.
pub fn check_hold() -> Result<()> {
    evaluate(hold_status(), UNKNOWN_IN_HELPER)
}

/// For the CLI, before any helper or pkexec process is started.
pub fn check_hold_before_dispatch() -> Result<()> {
    evaluate(hold_status(), UNKNOWN_BEFORE_HELPER)
}

/// Only the administrator provisions state after checking for pending work.
pub fn guarded(operation: impl FnOnce() -> Result<()>) -> Result<()> {
    use crate::process::{request_ack, BEGIN, VERIFIED};
    check_hold()?;
    locked(
        Path::new(STATE),
        || request_ack(BEGIN),
        || {
            operation()?;
            request_ack(VERIFIED)
        },
    )
}

/// A lost session exchange after BEGIN is attempted retains the marker, even
/// when the peer's acknowledgment was lost before the effect.
pub fn guarded_session(
    authorized: impl Fn() -> Result<()>,
    begin: impl FnOnce() -> Result<()>,
    effect: impl FnOnce() -> Result<()>,
    verified: impl FnOnce() -> Result<()>,
) -> Result<()> {
    check_hold()?;
    locked_session(Path::new(STATE), authorized, begin, effect, verified)
}

fn locked_session(
    dir: &Path,
    authorized: impl Fn() -> Result<()>,
    begin: impl FnOnce() -> Result<()>,
    effect: impl FnOnce() -> Result<()>,
    verified: impl FnOnce() -> Result<()>,
) -> Result<()> {
    locked(dir, &authorized, || {
        begin()?;
        authorized()?;
        effect()?;
        authorized()?;
        verified()?;
        authorized()
    })
}

fn locked(
    dir: &Path,
    authorize: impl FnOnce() -> Result<()>,
    operation: impl FnOnce() -> Result<()>,
) -> Result<()> {
    let directory = File::open(dir)?;
    let lock = File::open(dir.join("private"))?;
    lock.try_lock()
        .map_err(|_| uncertain("Helper is busy or cannot be locked."))?;
    check_pending(dir)?;
    let marker = dir.join(PENDING);
    let mut file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .mode(0o600)
        .open(&marker)?;
    let mut persist = || -> std::io::Result<()> {
        writeln!(file, "predator-helper v2 pid={}", std::process::id())?;
        file.sync_all()?;
        directory.sync_all()
    };
    persist().map_err(uncertain)?;
    let original = file.metadata().map_err(uncertain)?;
    let verify = || -> Result<()> {
        let current = fs::symlink_metadata(&marker).map_err(uncertain)?;
        ensure!(
            stamp(&original) == stamp(&current) && current.nlink() == 1,
            HOLD
        );
        for (handle, path) in [(&directory, dir.to_owned()), (&lock, dir.join("private"))] {
            let open = handle.metadata().map_err(uncertain)?;
            let named = fs::symlink_metadata(path).map_err(uncertain)?;
            ensure!(named.is_dir() && stamp(&open) == stamp(&named), HOLD);
        }
        Ok(())
    };
    verify()?;
    let result = authorize();
    verify()?;
    if result.is_ok() {
        // From this point every failure leaves the marker, including panics,
        // write errors, failed readback and loss of the acknowledgment.
        operation().map_err(uncertain)?;
    }
    // Only a verified completion acknowledged by the caller, or a known
    // pre-effect rejection, may retire this invocation's marker.
    verify()?;
    fs::remove_file(marker).map_err(uncertain)?;
    directory.sync_all().map_err(uncertain)?;
    // Explicit release also handles a concurrent fork temporarily holding
    // another copy of this descriptor before exec.
    lock.unlock().map_err(uncertain)?;
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::DirBuilder;
    use std::os::unix::fs::{symlink, DirBuilderExt, PermissionsExt};

    #[test]
    fn broker_revocation_and_ack_loss_preserve_only_uncertain_markers() {
        use std::cell::Cell;
        let dir = std::env::temp_dir().join(format!("r7-lifecycle-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::create_dir(dir.join("private")).unwrap();
        for fail_at in 0..=7 {
            let index = Cell::new(0);
            let step = || -> Result<()> {
                assert!(dir.join(PENDING).is_file());
                index.set(index.get() + 1);
                ensure!(index.get() != fail_at, "session lost");
                Ok(())
            };
            let result = locked_session(&dir, step, step, step, step);
            assert_eq!(result.is_ok(), fail_at == 0);
            assert_eq!(dir.join(PENDING).exists(), fail_at >= 2);
            if fail_at >= 2 {
                assert!(result.unwrap_err().to_string().starts_with(UNCERTAIN));
                assert!(locked_session(&dir, || panic!("replay"), step, step, step).is_err());
                fs::remove_file(dir.join(PENDING)).unwrap(); // fixture administrator
            }
        }
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn metadata_only_probe_fails_closed() {
        let dir = std::env::temp_dir().join(format!("probe-{}", std::process::id()));
        let read = |uid| probe(&dir, uid, |p| fs::symlink_metadata(p)).unwrap_or_default();
        assert_eq!(read(0), HoldStatus::Unknown);
        fs::create_dir(&dir).unwrap();
        let uid = fs::metadata(&dir).unwrap().uid();
        fs::set_permissions(&dir, fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(read(uid), HoldStatus::Unknown);
        DirBuilder::new()
            .mode(0o700)
            .create(dir.join("private"))
            .unwrap();
        assert_eq!(read(uid), HoldStatus::Clear);
        assert_eq!(read(uid ^ 1), HoldStatus::Unknown);
        assert_eq!(
            probe(&dir, uid, |_| Err(ErrorKind::PermissionDenied.into())).unwrap(),
            HoldStatus::Unknown
        );
        let marker = dir.join(PENDING);
        symlink("missing", &marker).unwrap();
        assert_eq!(read(uid), HoldStatus::Unknown);
        fs::remove_file(&marker).unwrap();
        let race = probe(&dir, uid, |p| {
            let before = fs::symlink_metadata(p);
            OpenOptions::new()
                .create_new(true)
                .write(true)
                .mode(0o600)
                .open(p)?;
            before
        });
        assert_eq!(race.unwrap_or_default(), HoldStatus::Unknown);
        assert_eq!(read(uid), HoldStatus::Held);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn unknown_refusal_is_distinguished_without_releasing_anything() {
        assert!(evaluate(HoldStatus::Clear, UNKNOWN_BEFORE_HELPER).is_ok());
        let held = evaluate(HoldStatus::Held, UNKNOWN_BEFORE_HELPER).unwrap_err();
        assert_eq!(held.to_string(), HOLD);
        let before = evaluate(HoldStatus::Unknown, UNKNOWN_BEFORE_HELPER)
            .unwrap_err()
            .to_string();
        let inside = evaluate(HoldStatus::Unknown, UNKNOWN_IN_HELPER)
            .unwrap_err()
            .to_string();
        for message in [&before, &inside] {
            assert!(message.starts_with(UNCERTAIN));
            assert!(message.contains(UNKNOWN));
            assert!(message.contains("earlier operation may still be unresolved"));
            assert!(!message.contains("outcome unresolved"));
        }
        assert!(before.contains("No request was sent"));
        assert!(!inside.contains("No request was sent"));
        assert!(inside.contains("before any hardware command"));
        assert_ne!(before, inside);
    }

    #[test]
    fn changed_lock_during_authorization_prevents_dispatch() {
        let dir = std::env::temp_dir().join(format!("lock-change-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let lock = dir.join("private");
        fs::create_dir(&lock).unwrap();
        let result = locked(
            &dir,
            || {
                fs::rename(&lock, dir.join("previous"))?;
                fs::create_dir(&lock)?;
                Ok(())
            },
            || panic!("changed lock allowed an effect"),
        );
        assert!(result.is_err() && dir.join(PENDING).exists());
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn replaced_marker_is_never_retired() {
        let dir = std::env::temp_dir().join(format!("replaced-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::create_dir(dir.join("private")).unwrap();
        let marker = dir.join(PENDING);
        let result = locked(
            &dir,
            || Ok(()),
            || {
                fs::remove_file(&marker)?;
                fs::write(&marker, "replacement")?;
                Ok(())
            },
        );
        assert!(result
            .unwrap_err()
            .to_string()
            .starts_with("MUTATION_UNCERTAIN:"));
        assert_eq!(fs::read_to_string(marker).unwrap(), "replacement");
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn contention_rejection_and_durable_hold() {
        let dir = std::env::temp_dir().join(format!("helper-fixture-{}", std::process::id()));
        DirBuilder::new().mode(0o700).create(&dir).unwrap();
        fs::create_dir(dir.join("private")).unwrap();
        locked(
            &dir,
            || Ok(()),
            || {
                assert!(locked(&dir, || Ok(()), || panic!("overlap")).is_err());
                Ok(())
            },
        )
        .unwrap();
        assert!(locked(
            &dir,
            || anyhow::bail!("preflight"),
            || panic!("unauthorized")
        )
        .is_err());
        check_pending(&dir).unwrap();
        assert!(locked(&dir, || Ok(()), || anyhow::bail!("lost confirmation")).is_err());
        for _ in 0..2 {
            let error = locked(&dir, || Ok(()), || panic!("retried")).unwrap_err();
            assert!(error.to_string().starts_with("MUTATION_UNCERTAIN:"));
        }
        fs::remove_file(dir.join(PENDING)).unwrap();
        fs::remove_dir(dir.join("private")).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
