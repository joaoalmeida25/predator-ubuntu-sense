use anyhow::{ensure, Result};
use predator_core::{
    domain::{gate::Gates, recovery::HoldStatus},
    lifecycle::check_hold_before_dispatch,
    process::{installed, run_exact, run_mutation, CONTRACT, MARKER},
};
#[cfg(test)]
use std::path::Path;

const PKEXEC: &str = "/usr/bin/pkexec";

use predator_core::broker::install::{installation, policy_matches};
fn compatible(response: Result<String>) -> bool {
    response.is_ok_and(|s| s.strip_suffix('\n').unwrap_or(&s) == CONTRACT)
}

pub fn preflight() -> (HoldStatus, Option<String>) {
    let status = predator_core::lifecycle::hold_status();
    if status.blocked() {
        return (status, None);
    }
    let error = available().err().map(|e| e.to_string());
    (status.reconcile(error.is_some()), error)
}

pub(crate) fn available() -> Result<&'static str> {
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
                "--peer-r7",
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
    argv.extend([
        MARKER,
        "--peer-r7",
        "--build-gates",
        &signature,
        "--require-hold-status",
    ]);
    if routine {
        argv.push("--routine-once");
    }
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
            assert!(actions[1].contains("<allow_active>auth_admin</allow_active>"));
            assert!(actions[1].contains("exec.argv1\">--desktop-session-v1</annotate>"));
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
