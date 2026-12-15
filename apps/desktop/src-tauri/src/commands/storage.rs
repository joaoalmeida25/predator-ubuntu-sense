use serde::{de::DeserializeOwned, Serialize};
use std::{
    fs::{self, DirBuilder, File, Metadata, OpenOptions},
    io::{self, ErrorKind, Read, Write},
    os::{
        fd::AsRawFd,
        unix::fs::{DirBuilderExt, MetadataExt, OpenOptionsExt},
    },
    path::{Component, Path, PathBuf},
};
use tauri::{AppHandle, Manager};
use uuid::Uuid;

const MAX_BYTES: u64 = 128 * 1024;
// Linux open(2) flags. Use the combined directory + no-follow mask for walks.
#[cfg(any(target_arch = "arm", target_arch = "aarch64"))]
const DIRECTORY_NOFOLLOW: i32 = 0o140000;
#[cfg(not(any(target_arch = "arm", target_arch = "aarch64")))]
const DIRECTORY_NOFOLLOW: i32 = 0o600000;
const NONBLOCK: i32 = 0o4000;
#[cfg(any(target_arch = "arm", target_arch = "aarch64"))]
const NOFOLLOW: i32 = 0o100000;
#[cfg(not(any(target_arch = "arm", target_arch = "aarch64")))]
const NOFOLLOW: i32 = 0o400000;

pub(super) trait Document: Default + DeserializeOwned + Serialize {
    const FILE: &'static str;
    fn validate(&self) -> Result<(), String>;
}

fn disk_error(error: io::Error) -> String {
    format!("Cannot access application data ({error})")
}

// Linux procfs anchors every lookup to a live descriptor, including rename's
// source and destination. Only single components are appended.
fn anchor(dir: &File) -> PathBuf {
    PathBuf::from(format!("/proc/self/fd/{}", dir.as_raw_fd()))
}

fn owned(meta: &Metadata) -> Result<(), String> {
    if meta.uid() != fs::metadata("/proc/self").map_err(disk_error)?.uid()
        || meta.mode() & 0o022 != 0
    {
        return Err(
            "Application data must belong to this user and deny group and other writes.".into(),
        );
    }
    Ok(())
}

fn directory(path: &Path, create: bool) -> Result<Option<File>, String> {
    if !path.is_absolute() || path.file_name().is_none() {
        return Err("Invalid application directory.".into());
    }
    let mut dir = File::open("/").map_err(disk_error)?;
    for part in path.components().skip(1) {
        let Component::Normal(name) = part else {
            return Err("Invalid application directory.".into());
        };
        let next = anchor(&dir).join(name);
        let open = || {
            OpenOptions::new()
                .read(true)
                .custom_flags(DIRECTORY_NOFOLLOW | NONBLOCK)
                .open(&next)
        };
        dir = match open() {
            Err(e) if e.kind() == ErrorKind::NotFound => {
                if !create {
                    return Ok(None);
                }
                match DirBuilder::new().mode(0o700).create(&next) {
                    Err(e) if e.kind() != ErrorKind::AlreadyExists => return Err(disk_error(e)),
                    _ => {}
                }
                dir.sync_all().map_err(disk_error)?;
                open().map_err(disk_error)?
            }
            other => other.map_err(disk_error)?,
        };
    }
    let meta = dir.metadata().map_err(disk_error)?;
    if !meta.is_dir() {
        return Err("Invalid application directory.".into());
    }
    // WebKit can create this exact XDG application directory first with
    // umask 002. Tighten only the opened directory, never a path, parent,
    // launcher or child. Existing documents must still pass every check.
    if path
        .file_name()
        .is_some_and(|s| s == "com.predatorubuntu.sense")
        && meta.mode() & 0o7777 == 0o775
        && meta.uid() == fs::metadata("/proc/self").map_err(disk_error)?.uid()
    {
        use std::os::unix::fs::PermissionsExt;
        dir.set_permissions(fs::Permissions::from_mode(0o700))
            .map_err(disk_error)?;
        dir.sync_all().map_err(disk_error)?;
        let after = dir.metadata().map_err(disk_error)?;
        if !same(&meta, &after) || after.mode() & 0o7777 != 0o700 {
            return Err("Cannot secure application directory.".into());
        }
        owned(&after)?;
    } else {
        owned(&meta)?;
    }
    Ok(Some(dir))
}

fn same(a: &Metadata, b: &Metadata) -> bool {
    a.dev() == b.dev() && a.ino() == b.ino()
}

fn still_current(path: &Path, dir: &File) -> Result<(), String> {
    let current = directory(path, false)?.ok_or("Application directory disappeared.")?;
    if !same(
        &dir.metadata().map_err(disk_error)?,
        &current.metadata().map_err(disk_error)?,
    ) {
        return Err("Application directory replaced.".into());
    }
    Ok(())
}

fn open_document(path: &Path) -> Result<Option<File>, String> {
    // Reject special files before opening them, even in a user-owned directory.
    match fs::symlink_metadata(path) {
        Ok(meta) if !meta.is_file() => {
            return Err("Expected a regular application data file.".into())
        }
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(disk_error(e)),
        _ => {}
    }
    let file = match OpenOptions::new()
        .read(true)
        .custom_flags(NOFOLLOW | NONBLOCK)
        .open(path)
    {
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        other => other.map_err(disk_error)?,
    };
    let meta = file.metadata().map_err(disk_error)?;
    owned(&meta)?;
    if !meta.is_file() || meta.nlink() != 1 || meta.len() > MAX_BYTES {
        return Err("Invalid or oversized application data file.".into());
    }
    Ok(Some(file))
}

// A non-cooperating editor can change bytes without replacing the inode.
fn unchanged(path: &Path, original: Option<(&File, &[u8])>) -> Result<(), String> {
    match (original, open_document(path)?) {
        (None, None) => return Ok(()),
        (Some((a, bytes)), Some(b))
            if same(
                &a.metadata().map_err(disk_error)?,
                &b.metadata().map_err(disk_error)?,
            ) =>
        {
            let mut current = Vec::new();
            b.take(MAX_BYTES + 1)
                .read_to_end(&mut current)
                .map_err(disk_error)?;
            if current == bytes {
                return Ok(());
            }
        }
        _ => {}
    }
    Err("Application data changed during access.".into())
}

fn read<T: Document>(dir: &File) -> Result<(T, Option<(File, Vec<u8>)>), String> {
    let path = anchor(dir).join(T::FILE);
    let Some(file) = open_document(&path)? else {
        return Ok((T::default(), None));
    };
    let mut data = Vec::new();
    (&file)
        .take(MAX_BYTES + 1)
        .read_to_end(&mut data)
        .map_err(disk_error)?;
    if data.len() as u64 > MAX_BYTES {
        return Err("Application data exceeds size limit.".into());
    }
    let doc: T = serde_json::from_slice(&data)
        .map_err(|_| format!("Invalid {}. Original file preserved.", T::FILE))?;
    doc.validate()?;
    unchanged(&path, Some((&file, &data)))?;
    Ok((doc, Some((file, data))))
}

fn load_from<T: Document>(path: &Path) -> Result<T, String> {
    let Some(dir) = directory(path, false)? else {
        return Ok(T::default());
    };
    dir.try_lock_shared()
        .map_err(|_| "Cannot lock application data. Retry shortly.")?;
    let (doc, _) = read(&dir)?;
    still_current(path, &dir)?;
    Ok(doc)
}

pub(super) fn load<T: Document>(app: &AppHandle) -> Result<T, String> {
    load_from(&app.path().app_data_dir().map_err(|e| e.to_string())?)
}

pub(super) fn update<T: Document, R>(
    app: &AppHandle,
    edit: impl FnOnce(&mut T) -> Result<R, String>,
) -> Result<R, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    write(&dir, edit, File::sync_all)
}

fn write<T: Document, R>(
    path: &Path,
    edit: impl FnOnce(&mut T) -> Result<R, String>,
    sync: impl FnOnce(&File) -> io::Result<()>,
) -> Result<R, String> {
    let dir = directory(path, true)?.ok_or("Missing application directory.")?;
    dir.try_lock()
        .map_err(|_| "Cannot lock application data. Retry shortly.")?;
    let (mut doc, original) = read::<T>(&dir)?;
    let result = edit(&mut doc)?;
    doc.validate()?;
    let data = serde_json::to_vec(&doc).map_err(|e| e.to_string())?;
    if data.len() as u64 > MAX_BYTES {
        return Err("Application data exceeds size limit.".into());
    }
    let target = anchor(&dir).join(T::FILE);
    let temp = anchor(&dir).join(format!(".{}.tmp", Uuid::new_v4()));
    let mut file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .mode(0o600)
        .custom_flags(NOFOLLOW)
        .open(&temp)
        .map_err(disk_error)?;
    let commit = (|| {
        file.write_all(&data)
            .and_then(|_| file.sync_all())
            .map_err(disk_error)?;
        still_current(path, &dir)?;
        unchanged(
            &target,
            original
                .as_ref()
                .map(|(file, data)| (file, data.as_slice())),
        )?;
        unchanged(&temp, Some((&file, &data)))?;
        fs::rename(&temp, &target).map_err(disk_error)
    })();
    if let Err(e) = commit {
        if fs::symlink_metadata(&temp).is_ok_and(|m| file.metadata().is_ok_and(|f| same(&m, &f))) {
            let _ = fs::remove_file(&temp);
        }
        return Err(e);
    }
    sync(&dir)
        .map_err(disk_error)
        .and_then(|_| still_current(path, &dir))
        .and_then(|_| unchanged(&target, Some((&file, &data))))
        .map_err(|e| {
            format!(
                "STORAGE_UNCERTAIN: {} was renamed. Reload and verify before retrying. {e}",
                T::FILE
            )
        })?;
    Ok(result)
}

// Private XDG entry only. Never follow, replace or remove a foreign launcher.
// The installed file itself is the launch preference, avoiding two-file commits.
pub(super) fn autostart(app: &AppHandle, change: Option<bool>) -> Result<bool, String> {
    let path = app
        .path()
        .config_dir()
        .map_err(|e| e.to_string())?
        .join("autostart");
    launcher(&path, change)
}

fn launcher(path: &Path, change: Option<bool>) -> Result<bool, String> {
    const CONTENT: &[u8] =
        include_bytes!("../../../../../packaging/session/predator-ubuntu-sense.desktop");
    let Some(dir) = directory(path, change == Some(true))? else {
        return Ok(false);
    };
    dir.try_lock()
        .map_err(|_| "Cannot lock autostart directory.")?;
    let target = anchor(&dir).join("predator-ubuntu-sense.desktop");
    let original = open_document(&target)?;
    if let Some(mut file) = original.as_ref() {
        let mut data = Vec::new();
        (&mut file)
            .take(CONTENT.len() as u64 + 1)
            .read_to_end(&mut data)
            .map_err(disk_error)?;
        if data != CONTENT {
            return Err("Different login entry found. It was left untouched.".into());
        }
    }
    still_current(path, &dir)?;
    unchanged(&target, original.as_ref().map(|file| (file, CONTENT)))?;
    let Some(enable) = change.filter(|v| *v != original.is_some()) else {
        return Ok(original.is_some());
    };
    let installed = if enable {
        let temp = anchor(&dir).join(format!(".{}.tmp", Uuid::new_v4()));
        let mut file = OpenOptions::new()
            .create_new(true)
            .write(true)
            .mode(0o600)
            .custom_flags(NOFOLLOW)
            .open(&temp)
            .map_err(disk_error)?;
        let commit = (|| {
            file.write_all(CONTENT)
                .and_then(|_| file.sync_all())
                .map_err(disk_error)?;
            still_current(path, &dir)?;
            unchanged(&temp, Some((&file, CONTENT)))?;
            // Atomic no-clobber publication. Remove the temporary link before verification.
            fs::hard_link(&temp, &target).map_err(disk_error)
        })();
        if fs::symlink_metadata(&temp).is_ok_and(|m| file.metadata().is_ok_and(|f| same(&m, &f))) {
            fs::remove_file(&temp)
                .map_err(|e| format!("STORAGE_UNCERTAIN: Check login entry ({e})"))?;
        }
        commit?;
        Some(file)
    } else {
        fs::remove_file(&target).map_err(disk_error)?;
        None
    };
    dir.sync_all()
        .map_err(disk_error)
        .and_then(|_| still_current(path, &dir))
        .and_then(|_| unchanged(&target, installed.as_ref().map(|file| (file, CONTENT))))
        .map_err(|e| format!("STORAGE_UNCERTAIN: Reload login state. {e}"))?;
    Ok(enable)
}

#[cfg(test)]
mod tests {
    use super::super::preferences::Preferences;
    use super::*;
    use std::os::unix::fs::symlink;

    fn fixture() -> PathBuf {
        std::env::temp_dir().join(Uuid::new_v4().to_string())
    }

    fn save_default(dir: &Path) -> Result<(), String> {
        write(dir, |_: &mut Preferences| Ok(()), File::sync_all)
    }

    #[test]
    fn webkit_directory_is_tightened_without_touching_children_or_aliases() {
        use std::os::unix::fs::PermissionsExt;
        let root = fixture();
        let dir = root.join("com.predatorubuntu.sense");
        let other = root.join("other");
        fs::create_dir_all(&other).unwrap();
        fs::set_permissions(&other, fs::Permissions::from_mode(0o775)).unwrap();
        symlink(&other, &dir).unwrap();
        assert!(save_default(&dir).is_err() && save_default(&other).is_err());
        assert_eq!(other.metadata().unwrap().mode() & 0o777, 0o775);
        fs::remove_file(&dir).unwrap();
        fs::rename(other, &dir).unwrap();
        let legacy = br#"{"pollIntervalSeconds":9,"startOnLogin":false,"reapplyOnResume":false}"#;
        let file = dir.join(Preferences::FILE);
        fs::write(&file, legacy).unwrap();
        fs::set_permissions(&file, fs::Permissions::from_mode(0o600)).unwrap();
        let doc = load_from::<Preferences>(&dir).unwrap();
        assert_eq!(serde_json::to_value(doc).unwrap()["pollIntervalSeconds"], 9);
        assert_eq!(dir.metadata().unwrap().mode() & 0o777, 0o700);
        assert_eq!(fs::read(&file).unwrap(), legacy);
        save_default(&dir).unwrap();
        assert!(fs::read_to_string(&file).unwrap().contains("system"));
        fs::set_permissions(&dir, fs::Permissions::from_mode(0o777)).unwrap();
        assert!(save_default(&dir).is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn launcher_never_overwrites_foreign_content() {
        let dir = fixture();
        assert!(!launcher(&dir, None).unwrap() && !dir.exists());
        assert!(launcher(&dir, Some(true)).unwrap() && launcher(&dir, None).unwrap());
        assert!(!launcher(&dir, Some(false)).unwrap());
        let file = dir.join("predator-ubuntu-sense.desktop");
        fs::write(&file, "other").unwrap();
        for change in [Some(true), Some(false)] {
            assert!(launcher(&dir, change).is_err());
        }
        assert_eq!(fs::read(file).unwrap(), b"other");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn corrupt_or_oversized_documents_are_preserved() {
        let dir = fixture();
        save_default(&dir).unwrap();
        assert!(load_from::<Preferences>(&dir).is_ok());
        for invalid in [b"{".to_vec(), vec![b' '; MAX_BYTES as usize + 1]] {
            let file = dir.join(Preferences::FILE);
            fs::write(&file, &invalid).unwrap();
            assert!(save_default(&dir).is_err());
            assert_eq!(fs::read(file).unwrap(), invalid);
        }
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn aliases_and_swapped_directories_fail_closed() {
        let dir = fixture();
        let alias = fixture();
        save_default(&dir).unwrap();
        symlink(&dir, &alias).unwrap();
        assert!(load_from::<Preferences>(&alias).is_err() && save_default(&alias).is_err());
        fs::remove_file(&alias).unwrap();
        let result = write(
            &dir,
            |_: &mut Preferences| {
                fs::rename(&dir, &alias).unwrap();
                symlink(&alias, &dir).unwrap();
                Ok(())
            },
            File::sync_all,
        );
        assert!(result.is_err());
        fs::remove_file(dir).unwrap();
        let file = alias.join(Preferences::FILE);
        fs::rename(&file, alias.join("original")).unwrap();
        symlink("original", &file).unwrap();
        assert!(load_from::<Preferences>(&alias).is_err() && save_default(&alias).is_err());
        fs::remove_dir_all(alias).unwrap();
    }

    #[test]
    fn changed_target_and_unsafe_permissions_are_refused() {
        use std::os::unix::fs::PermissionsExt;
        let dir = fixture();
        save_default(&dir).unwrap();
        let path = dir.join(Preferences::FILE);
        assert_eq!(path.metadata().unwrap().mode() & 0o777, 0o600);
        let result = write(
            &dir,
            |_: &mut Preferences| {
                fs::rename(&path, dir.join("old")).unwrap();
                fs::write(&path, b"replacement").unwrap();
                Ok(())
            },
            File::sync_all,
        );
        assert!(result.is_err());
        assert_eq!(fs::read(&path).unwrap(), b"replacement");
        fs::rename(dir.join("old"), &path).unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o660)).unwrap();
        assert!(load_from::<Preferences>(&dir).is_err() && save_default(&dir).is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn directory_sync_failure_reports_visible_commit() {
        let dir = fixture();
        let e = write(
            &dir,
            |_: &mut Preferences| Ok(()),
            |_| Err(io::Error::other("injected sync failure")),
        )
        .unwrap_err();
        assert!(e.starts_with("STORAGE_UNCERTAIN:"));
        assert!(dir.join(Preferences::FILE).is_file());
        load_from::<Preferences>(&dir).unwrap();
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn in_place_changes_are_preserved_and_post_rename_changes_are_uncertain() {
        let dir = fixture();
        save_default(&dir).unwrap();
        let path = dir.join(Preferences::FILE);
        let tamper = || fs::write(&path, b"replacement").unwrap();
        let before = write(
            &dir,
            |_: &mut Preferences| {
                tamper();
                Ok(())
            },
            File::sync_all,
        );
        let preserved = fs::read(&path).unwrap() == b"replacement";
        fs::remove_file(&path).unwrap();
        let after = write(
            &dir,
            |_: &mut Preferences| Ok(()),
            |_| {
                tamper();
                Ok(())
            },
        );
        fs::remove_dir_all(dir).unwrap();
        assert!(before.is_err() && preserved, "overwrote changed data");
        assert!(after.unwrap_err().starts_with("STORAGE_UNCERTAIN:"));
    }
}
