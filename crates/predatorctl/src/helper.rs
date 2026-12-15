use anyhow::{ensure, Result};
use predator_core::{
    domain::{gate::Gates, recovery::HoldStatus},
    lifecycle::check_hold_before_dispatch,
    process::{installed, run_exact, run_mutation, CONTRACT, MARKER},
};
use std::path::Path;

const PKEXEC: &str = "/usr/bin/pkexec";

fn installation(exe: Option<&Path>) -> Result<(&'static str, &'static str)> {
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

fn compatible(response: Result<String>) -> bool {
    response.is_ok_and(|s| s.strip_suffix('\n').unwrap_or(&s) == CONTRACT)
}

fn policy_matches(cli: &str) -> bool {
    use std::fs;
    let (name, expected): (&str, &[u8]) = match cli {
        "/usr/bin/predatorctl" => (
            "com.predatorubuntu.sense.packaged.policy",
            include_bytes!(
                "../../../apps/desktop/src-tauri/com.predatorubuntu.sense.packaged.policy"
            ),
        ),
        "/usr/local/bin/predatorctl" => (
            "com.predatorubuntu.sense.policy",
            include_bytes!("../../../packaging/polkit/com.predatorubuntu.sense.policy"),
        ),
        _ => return false,
    };
    let path = Path::new("/usr/share/polkit-1/actions").join(name);
    path.ancestors()
        .skip(1)
        .all(|dir| fs::symlink_metadata(dir).is_ok_and(|m| predator_core::process::trusted_dir(&m)))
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

pub fn preflight() -> (HoldStatus, Option<String>) {
    let status = predator_core::lifecycle::hold_status();
    if status.blocked() {
        return (status, None);
    }
    let error = available().err().map(|e| e.to_string());
    (status.reconcile(error.is_some()), error)
}

fn available() -> Result<&'static str> {
    check_hold_before_dispatch()?;
    let (cli, helper) = installation(std::env::current_exe().ok().as_deref())?;
    ensure!(
        installed(cli) && installed(PKEXEC) && installed(helper),
        "Trusted predatorctl, predator-helper and pkexec installations are required."
    );
    ensure!(
        policy_matches(cli),
        "Matching administrator-authenticated policy required."
    );
    ensure!(
        compatible(run_exact(
            helper,
            &[
                MARKER,
                "--build-gates",
                &Gates::compiled().signature(),
                "--require-hold-status",
                "compatibility"
            ],
            1
        )),
        "Missing or incompatible helper response. Install matching companions."
    );
    Ok(helper)
}

pub fn run_privileged_helper(args: &[&str], relay: bool) -> Result<()> {
    let start = std::time::Instant::now();
    predator_core::diagnostics::event(
        "cli",
        "authorization",
        "start",
        serde_json::json!({"args": args}),
    );
    let result = run_privileged_helper_inner(args, relay);
    predator_core::diagnostics::event(
        "cli",
        "authorization",
        if result.is_ok() { "result" } else { "error" },
        serde_json::json!({"args": args, "durationMs": start.elapsed().as_millis(), "error": result.as_ref().err().map(|e| format!("{e:#}"))}),
    );
    result
}

fn routine_args(args: &[&str]) -> bool {
    matches!(
        args,
        ["profile", "set", _, "--confirm-fan-effects"]
            | ["fan", "set", "auto" | "max"]
            | ["fan", "set", "manual", _, _]
            | ["lighting", "keyboard" | "lid-static", _, _]
            | ["lighting", "zone", _, _, _]
            | ["lighting", "effect", _, _, _, _, _]
            | ["battery", "limiter", "on" | "off"]
            | ["battery", "calibration", "stop"]
            | [
                "settings",
                "boot-sound" | "backlight-timeout" | "lcd-override",
                "on" | "off"
            ]
            | ["settings", "usb-charging", "set", _]
    )
}

fn run_privileged_helper_inner(args: &[&str], relay: bool) -> Result<()> {
    let helper = available()?;
    let signature = Gates::compiled().signature();
    let routine = routine_args(args);
    let mut argv = vec!["--disable-internal-agent", helper];
    if routine {
        argv.push("--routine-controls");
    }
    argv.extend([MARKER, "--build-gates", &signature, "--require-hold-status"]);
    predator_core::diagnostics::event(
        "cli",
        "authorization_mode",
        "start",
        serde_json::json!({"routine": routine, "args": args}),
    );
    argv.extend_from_slice(args);
    let result = run_mutation(PKEXEC, &argv, 45, relay)?;
    println!("{result}");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn policies_separate_routine_from_critical_authorization() {
        for policy in [
            include_str!("../../../packaging/polkit/com.predatorubuntu.sense.policy"),
            include_str!(
                "../../../apps/desktop/src-tauri/com.predatorubuntu.sense.packaged.policy"
            ),
        ] {
            assert_eq!(policy.matches("<action ").count(), 2);
            assert_eq!(policy.matches("<allow_any>no</allow_any>").count(), 2);
            assert_eq!(
                policy
                    .matches("<allow_inactive>no</allow_inactive>")
                    .count(),
                2
            );
            let actions: Vec<_> = policy.split("<action ").skip(1).collect();
            assert!(actions[0].contains("<allow_active>auth_admin</allow_active>"));
            assert!(actions[0].contains("exec.argv1\">--contract-v2</annotate>"));
            assert!(!actions[0].contains("_keep"));
            assert!(actions[1].contains("<allow_active>auth_admin_keep</allow_active>"));
            assert!(actions[1].contains("exec.argv1\">--routine-controls</annotate>"));
            assert!(!policy.contains(">yes<"));
        }
    }

    #[test]
    fn routine_cli_routing_is_explicit() {
        assert!(routine_args(&["fan", "set", "manual", "60", "70"]));
        assert!(routine_args(&[
            "profile",
            "set",
            "quiet",
            "--confirm-fan-effects"
        ]));
        assert!(routine_args(&["battery", "calibration", "stop"]));
        for args in [
            &["drivers", "init"][..],
            &["battery", "calibration", "start", "--confirm-high-impact"][..],
            &["lighting", "probe", "button"][..],
            &["unknown", "set"][..],
        ] {
            assert!(!routine_args(args));
        }
    }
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
    #[test]
    fn only_exact_installations_and_matching_responses() {
        for path in [
            None,
            Some(Path::new("/tmp/predatorctl")),
            Some(Path::new("/usr/bin/predatorctl (deleted)")),
        ] {
            assert!(installation(path).is_err());
        }
        assert_eq!(
            installation(Some(Path::new("/usr/bin/predatorctl")))
                .unwrap()
                .1,
            "/usr/lib/predator-ubuntu-sense/predator-helper"
        );
        assert_eq!(
            installation(Some(Path::new("/usr/local/bin/predatorctl")))
                .unwrap()
                .1,
            "/usr/local/bin/predator-helper"
        );
        assert!(compatible(Ok(CONTRACT.into())));
        assert!(compatible(Ok(format!("{CONTRACT}\n"))));
        for wrong in [
            format!(" {CONTRACT}"),
            format!("{CONTRACT} "),
            format!("{CONTRACT}\n\n"),
        ] {
            assert!(!compatible(Ok(wrong)));
        }
        assert!(!compatible(Ok("predator-helper lifecycle-v1".into())));
        assert!(!compatible(Err(anyhow::anyhow!("probe timed out"))));
    }
}
