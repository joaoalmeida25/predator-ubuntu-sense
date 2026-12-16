use predator_core::process::{installed, run, run_mutation, HOLD, MARKER, UNCERTAIN};
use std::{path::Path, sync::Mutex};

use predator_core::broker::Routine;
use std::sync::atomic::{AtomicBool, Ordering};

static HELD: AtomicBool = AtomicBool::new(false);
static WRITER: Mutex<()> = Mutex::new(());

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
            HELD.store(true, Ordering::SeqCst);
            HOLD.to_owned()
        })?
}

pub(super) fn cli() -> Result<&'static str, String> {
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

pub(super) fn writer() -> Result<std::sync::MutexGuard<'static, ()>, String> {
    let lock = WRITER.try_lock().map_err(|_| {
        if held() {
            HOLD
        } else {
            "Another hardware operation is in progress."
        }
        .to_owned()
    })?;
    if held() {
        return Err(HOLD.into());
    }
    Ok(lock)
}

pub(super) fn held() -> bool {
    HELD.load(Ordering::SeqCst) || WRITER.is_poisoned()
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

fn routine(args: &[&str]) -> Result<Option<Routine>, String> {
    let byte = |s: &str| {
        s.parse::<u8>()
            .map_err(|_| "Invalid control value".to_owned())
    };
    let toggle = |s: &str| match s {
        "on" => Ok(true),
        "off" => Ok(false),
        _ => Err("Invalid toggle".to_owned()),
    };
    Ok(Some(match args {
        ["profile", "set", profile, "--confirm-fan-effects"] => Routine::Profile {
            profile: profile.to_string(),
            confirmed_profile: profile.to_string(),
        },
        ["fan", "set", "auto"] => Routine::FanAuto {},
        ["fan", "set", "max"] => Routine::FanMax {},
        ["fan", "set", "manual", cpu, gpu] => Routine::FanManual {
            cpu: byte(cpu)?,
            gpu: byte(gpu)?,
        },
        ["rgb", "set", "keyboard", "--color", color, "--brightness", brightness] => {
            Routine::Keyboard {
                color: color.to_string(),
                brightness: byte(brightness)?,
            }
        }
        ["rgb", "set", "lid", "--color", color, "--brightness", brightness] => Routine::Lid {
            color: color.to_string(),
            brightness: byte(brightness)?,
        },
        ["rgb", "zone", "set", zone, "--color", color, "--brightness", brightness] => {
            Routine::Zone {
                zone: byte(zone)?,
                color: color.to_string(),
                brightness: byte(brightness)?,
            }
        }
        ["rgb", "effect", "set", effect, "--color", color, "--brightness", brightness, "--speed", speed, "--direction", direction] => {
            Routine::Effect {
                effect: effect.to_string(),
                color: color.to_string(),
                brightness: byte(brightness)?,
                speed: byte(speed)?,
                direction: byte(direction)?,
            }
        }
        ["settings", "boot-sound", v] => Routine::BootSound {
            enabled: toggle(v)?,
        },
        ["settings", "backlight-timeout", v] => Routine::BacklightTimeout {
            enabled: toggle(v)?,
        },
        ["settings", "lcd-override", v] => Routine::LcdOverride {
            enabled: toggle(v)?,
        },
        ["settings", "usb-charging", "set", level] => Routine::UsbCharging {
            level: byte(level)?,
        },
        ["battery", "limiter", v] => Routine::Limiter {
            enabled: toggle(v)?,
        },
        ["battery", "calibration", "stop"] => Routine::CalibrationStop {},
        _ => return Ok(None),
    }))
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
        argv.extend_from_slice(&[MARKER, "--peer-r7", "--build-gates", signature.as_str()]);
    }
    if mutation {
        argv.push("--require-hold-status");
    }
    argv.extend_from_slice(args);
    if mutation {
        let _writer = writer()?;
        let result = match routine(args)? {
            Some(request) => super::broker::mutate(program, request),
            None => run_mutation(program, &argv, 55, false).map_err(|error| format!("{error:#}")),
        };
        if result.as_ref().is_err_and(|e| e.starts_with(UNCERTAIN)) {
            HELD.store(true, Ordering::SeqCst);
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
