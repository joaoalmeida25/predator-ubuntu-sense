use predator_core::process::{installed, run, run_mutation, HOLD, MARKER, UNCERTAIN};
use std::{path::Path, sync::Mutex};

static HELD: Mutex<bool> = Mutex::new(false);

pub async fn blocking<T: Send + 'static>(
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|_| "Backend task interrupted.".to_owned())?
}

pub async fn blocking_mutation<T: Send + 'static>(
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|_| {
            *HELD.lock().unwrap_or_else(|e| e.into_inner()) = true;
            HOLD.to_owned()
        })?
}

fn cli() -> Result<&'static str, String> {
    let packaged = "/usr/bin/predatorctl";
    let local = "/usr/local/bin/predatorctl";
    let exe = std::env::current_exe().map_err(|_| "Cannot resolve desktop identity.")?;
    let path = if exe.parent() == Some(Path::new("/usr/bin"))
        || !matches!(std::fs::symlink_metadata(packaged), Err(e) if e.kind() == std::io::ErrorKind::NotFound)
    {
        packaged
    } else {
        local
    };
    installed(path)
        .then_some(path)
        .ok_or_else(|| "A trusted predatorctl installation is required.".into())
}

pub(super) fn held() -> bool {
    HELD.lock().map_or(true, |held| *held)
}

// Fail closed for new commands. A target probe sends a selector write.
fn is_mutation(args: &[&str]) -> bool {
    !matches!(
        args,
        ["snapshot"]
            | ["status"]
            | ["drivers", "status"]
            | ["profile", "get" | "list"]
            | ["recovery", "plan"]
            | ["display", "status"]
            | ["hotkey", "status" | "observe"]
            | ["battery", "calibration", "get"]
    )
}

pub fn run_predatorctl(args: &[&str]) -> Result<String, String> {
    let mutation = is_mutation(args);
    let start = std::time::Instant::now();
    if mutation {
        predator_core::diagnostics::event(
            "desktop",
            "predatorctl",
            "start",
            serde_json::json!({"args": args}),
        );
    }
    let result = run_predatorctl_inner(args);
    if mutation || (result.is_err() && args != ["snapshot"]) {
        let phase = if result.is_ok() { "result" } else { "error" };
        let detail = match &result {
            Ok(value) => {
                serde_json::json!({"args": args, "durationMs": start.elapsed().as_millis(), "message": value})
            }
            Err(error) => {
                serde_json::json!({"args": args, "durationMs": start.elapsed().as_millis(), "error": error})
            }
        };
        predator_core::diagnostics::event("desktop", "predatorctl", phase, detail);
    }
    result
}

fn run_predatorctl_inner(args: &[&str]) -> Result<String, String> {
    let program = cli()?;
    let mutation = is_mutation(args);
    let mut argv = Vec::new();
    let signature = predator_core::domain::gate::Gates::compiled().signature();
    if mutation
        || args == ["snapshot"]
        || args == ["recovery", "plan"]
        || args == ["hotkey", "observe"]
    {
        argv.extend_from_slice(&[MARKER, "--build-gates", signature.as_str()]);
    }
    if mutation {
        argv.push("--require-hold-status");
    }
    argv.extend_from_slice(args);
    if mutation {
        let mut held = HELD.lock().map_err(|_| HOLD.to_string())?;
        if *held {
            return Err(HOLD.into());
        }
        let result = run_mutation(program, &argv, 55, false).map_err(|error| format!("{error:#}"));
        if result.as_ref().is_err_and(|e| e.starts_with(UNCERTAIN)) {
            *held = true;
        }
        return result;
    }
    let response = run(program, &argv, 8).map_err(|error| format!("{error:#}"))?;
    if response.is_empty() {
        return Err("Empty response from predatorctl.".into());
    }
    Ok(response)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_write_shape_is_classified_as_a_mutation() {
        for args in [
            "profile set quiet",
            "fan set auto",
            "fan set manual 60 60",
            "rgb set keyboard --color fff --brightness 1",
            "rgb zone set 1 --color fff --brightness 1",
            "rgb effect set wave --color fff --brightness 1 --speed 5 --direction 1",
            "battery limiter on",
            "battery calibration start --confirm",
            "battery calibration stop",
            "rgb target probe lid",
            "rgb target probe button",
            "settings boot-sound off",
            "settings lcd-override on",
            "settings usb-charging set 10",
        ] {
            assert!(is_mutation(&args.split(' ').collect::<Vec<_>>()), "{args}");
        }
        for args in [
            "snapshot",
            "status",
            "drivers status",
            "profile get",
            "profile list",
            "recovery plan",
            "hotkey observe",
            "display status",
            "battery calibration get",
        ] {
            assert!(!is_mutation(&args.split(' ').collect::<Vec<_>>()), "{args}");
        }
    }
}
