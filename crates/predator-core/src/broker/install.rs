use anyhow::Result;
use std::path::Path;
pub fn installation(exe: Option<&Path>) -> Result<(&'static str, &'static str)> {
    match exe.and_then(Path::to_str) {
        Some("/usr/bin/predatorctl") => Ok((
            "/usr/bin/predatorctl",
            "/usr/lib/predator-ubuntu-sense/predator-helper",
        )),
        Some("/usr/local/bin/predatorctl") => Ok((
            "/usr/local/bin/predatorctl",
            "/usr/local/bin/predator-helper",
        )),
        _ => anyhow::bail!("Cannot establish the installed predatorctl identity."),
    }
}

pub fn policy_matches(cli: &str) -> bool {
    use std::fs;
    let (name, expected): (&str, &[u8]) = match cli {
        "/usr/bin/predatorctl" => (
            "com.predatorubuntu.sense.packaged.policy",
            include_bytes!(
                "../../../../apps/desktop/src-tauri/com.predatorubuntu.sense.packaged.policy"
            ),
        ),
        "/usr/local/bin/predatorctl" => (
            "com.predatorubuntu.sense.policy",
            include_bytes!("../../../../packaging/polkit/com.predatorubuntu.sense.policy"),
        ),
        _ => return false,
    };
    let path = Path::new("/usr/share/polkit-1/actions").join(name);
    path.ancestors()
        .skip(1)
        .all(|dir| fs::symlink_metadata(dir).is_ok_and(|m| crate::process::trusted_dir(&m)))
        && verified_policy(&path, expected, 0)
}

fn verified_policy(path: &Path, expected: &[u8], owner: u32) -> bool {
    use std::{fs, os::unix::fs::MetadataExt};
    fs::symlink_metadata(path).is_ok_and(|m| {
        m.is_file()
            && m.uid() == owner
            && m.nlink() == 1
            && m.mode() & 0o7777 == 0o644
            && m.len() == expected.len() as u64
    }) && fs::read(path).is_ok_and(|bytes| bytes == expected)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn policy_requires_exact_protected_bytes() {
        use std::{
            fs,
            os::unix::fs::{MetadataExt, PermissionsExt},
        };
        let dir = std::env::temp_dir().join(format!("policy-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("policy");
        let uid = fs::metadata(&dir).unwrap().uid();
        let data = b"auth_admin";
        assert!(!verified_policy(&path, data, uid));
        fs::write(&path, data).unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o644)).unwrap();
        assert!(verified_policy(&path, data, uid));
        assert!(!verified_policy(&path, b"auth_other", uid));
        assert!(!verified_policy(&path, data, uid ^ 1));
        fs::hard_link(&path, dir.join("alias")).unwrap();
        assert!(!verified_policy(&path, data, uid));
        fs::remove_dir_all(dir).unwrap();
    }
}
