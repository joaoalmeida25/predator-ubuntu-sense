use super::command_runner::{blocking, blocking_mutation, run_predatorctl};
use predator_core::{
    adapters::{ene_rgb, lighting},
    domain::{
        battery::{self, CalibrationRequest, CalibrationState},
        control::{ControlSnapshot, USB_CHARGING_LEVELS},
        fan::FanRequest,
        gate::{Gates, GATED},
        lighting::{LightingRequest, LightingTarget, BUTTON_BLOCKED},
        performance::PerformanceProfile,
        rgb::{validate_lighting, RgbColor},
    },
};
use serde::Serialize;
use tauri::AppHandle;

#[derive(Debug, Serialize)]
pub struct ActionResult {
    pub message: String,
}

#[derive(Serialize)]
pub struct DesktopSnapshot {
    #[serde(flatten)]
    snapshot: ControlSnapshot,
    #[serde(rename = "lightingHistory")]
    lighting_history: super::lighting_history::LightingHistory,
}

#[tauri::command]
pub async fn get_control_snapshot(app: AppHandle) -> Result<DesktopSnapshot, String> {
    blocking(move || {
        let snapshot = snapshot()?;
        let lighting_history = if snapshot.runtime.mutation_hold {
            Default::default()
        } else {
            super::lighting_history::load(&app)
        };
        Ok(DesktopSnapshot {
            snapshot,
            lighting_history,
        })
    })
    .await
}

pub(super) fn snapshot() -> Result<ControlSnapshot, String> {
    let json = run_predatorctl(&["snapshot"])?;
    let mut data: ControlSnapshot =
        serde_json::from_str(&json).map_err(|e| format!("Invalid predatorctl snapshot ({e})"))?;
    data.runtime.mutation_hold |= super::command_runner::held();
    Ok(data.validated())
}

fn lighting_gate(targets: bool) -> Result<(), String> {
    if let Some(reason) = Gates::compiled().lighting_refusal(targets) {
        return Err(reason.into());
    }
    ene_rgb::ensure_dispatch_ready().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn probe_lighting_target(target: String) -> Result<ActionResult, String> {
    blocking_mutation(move || {
        let target = LightingTarget::parse(&target)?;
        lighting_gate(true)?;
        let message = run_predatorctl(&["rgb", "target", "probe", target.as_str()])?;
        Ok(ActionResult {
            message: format!("{} — {message}", target.as_str()),
        })
    })
    .await
}

#[tauri::command]
pub async fn set_battery_calibration(
    running: bool,
    confirmation: Option<String>,
) -> Result<ActionResult, String> {
    blocking_mutation(move || {
        let request = if running {
            battery::confirm(confirmation.as_deref().unwrap_or_default())?;
            CalibrationRequest::Start
        } else {
            CalibrationRequest::Stop
        };
        let current = snapshot()?;
        let capability = current.capabilities.battery_calibration;
        if !capability.available {
            return Err(capability.reason.unwrap_or_else(|| GATED.into()));
        }
        battery::preflight(
            request,
            CalibrationState {
                running: current.power.battery_calibration,
                ac_connected: current.telemetry.ac_connected,
                battery_limiter: current.power.battery_limiter,
            },
        )?;
        let message = if running {
            run_predatorctl(&["battery", "calibration", "start", "--confirm"])?
        } else {
            run_predatorctl(&["battery", "calibration", "stop"])?
        };
        Ok(ActionResult { message })
    })
    .await
}

#[derive(Clone, Copy)]
pub(super) enum Change<'a> {
    Profile(&'a str),
    Fan(&'a str),
    FanManual(u8, u8),
    Lighting(&'a str, &'a str, u8),
    LightingZone(u8, &'a str, u8),
    LightingEffect(&'a str, &'a str, u8, u8, u8),
    BatteryLimiter(bool),
    BootSound(bool),
    BacklightTimeout(bool),
    LcdOverride(bool),
    UsbCharging(u8),
}

impl Change<'_> {
    pub(super) fn feature(&self) -> String {
        match self {
            Self::Profile(_) => "profile",
            Self::Fan(_) => "fanMode",
            Self::FanManual(..) => "fanManual",
            Self::Lighting(device, ..) => return format!("lighting.{device}"),
            Self::LightingZone(zone, ..) => return format!("lighting.keyboard.zone.{zone}"),
            Self::LightingEffect(effect, ..) => {
                return format!("lighting.keyboard.effect.{effect}")
            }
            Self::BatteryLimiter(_) => "batteryLimiter",
            Self::BootSound(_) => "bootSound",
            Self::BacklightTimeout(_) => "backlightTimeout",
            Self::LcdOverride(_) => "lcdOverride",
            Self::UsbCharging(_) => "usbCharging",
        }
        .to_owned()
    }

    pub(super) fn supported(&self, snapshot: &ControlSnapshot) -> bool {
        let caps = &snapshot.capabilities;
        let light = &snapshot.lighting;
        let perf = &snapshot.performance;
        match self {
            Self::Profile(id) => {
                caps.performance_profile.available && perf.profiles.iter().any(|row| row.id == *id)
            }
            Self::Fan(mode) => {
                caps.fan_mode.available
                    && perf.fan_modes.iter().any(|value| value.as_str() == *mode)
            }
            Self::FanManual(..) => caps.fan_manual.available,
            Self::Lighting(device, ..) => {
                light.devices.iter().any(|d| d.id == *device && d.available)
            }
            Self::LightingZone(zone, ..) => caps.lighting.available && light.zones.contains(zone),
            Self::LightingEffect(effect, ..) => {
                caps.lighting.available
                    && light.effects.iter().any(|value| value.as_str() == *effect)
            }
            Self::BatteryLimiter(_) => caps.battery_limiter.available,
            Self::BootSound(_) => caps.boot_sound.available,
            Self::BacklightTimeout(_) => caps.backlight_timeout.available,
            Self::LcdOverride(_) => caps.lcd_override.available,
            Self::UsbCharging(_) => caps.usb_charging.available,
        }
    }

    pub(super) fn execute(self) -> Result<ActionResult, String> {
        let gates = Gates::compiled();
        if matches!(self, Self::Profile(_) | Self::BatteryLimiter(_)) {
            let current = snapshot()?;
            if current.runtime.mutation_hold {
                return Err(predator_core::process::HOLD.into());
            }
            if !self.supported(&current) {
                return Err(
                    "Unavailable on fresh preflight. Refresh before changing settings.".into(),
                );
            }
        }
        match &self {
            Self::Fan(_) if !gates.fan => return Err(GATED.into()),
            Self::FanManual(..) if !gates.fan_manual => return Err(GATED.into()),
            Self::LcdOverride(_) | Self::UsbCharging(_) if !gates.settings => {
                return Err(GATED.into())
            }
            Self::Lighting("button", ..) => return Err(BUTTON_BLOCKED.into()),
            Self::Lighting(device, ..) => lighting_gate(*device == "lid")?,
            Self::LightingZone(..) | Self::LightingEffect(..) => lighting_gate(false)?,
            _ => {}
        }
        let toggle = |enabled: bool| if enabled { "on" } else { "off" };
        let message = match self {
            Self::Profile(id) => {
                let profile = id.parse::<PerformanceProfile>()?;
                run_predatorctl(&["profile", "set", profile.as_str(), "--confirm-fan-effects"])
            }
            Self::Fan(mode) => {
                predator_core::domain::control::validate_fan_argument(mode)?;
                run_predatorctl(&["fan", "set", mode])
            }
            Self::FanManual(cpu, gpu) => {
                FanRequest::manual(cpu, gpu)?;
                run_predatorctl(&["fan", "set", "manual", &cpu.to_string(), &gpu.to_string()])
            }
            Self::Lighting(device, color, brightness) => {
                validate_lighting(device, color, brightness)?;
                run_predatorctl(&[
                    "rgb",
                    "set",
                    device,
                    "--color",
                    color,
                    "--brightness",
                    &brightness.to_string(),
                ])
            }
            Self::LightingZone(zone, color, brightness) => {
                check_lighting(&LightingRequest::Zone {
                    zone,
                    color: RgbColor::from_hex(color)?,
                    brightness,
                })?;
                run_predatorctl(&[
                    "rgb",
                    "zone",
                    "set",
                    &zone.to_string(),
                    "--color",
                    color,
                    "--brightness",
                    &brightness.to_string(),
                ])
            }
            Self::LightingEffect(effect, color, brightness, speed, direction) => {
                check_lighting(&LightingRequest::Effect {
                    effect: effect.to_owned(),
                    color: RgbColor::from_hex(color)?,
                    brightness,
                    speed,
                    direction,
                })?;
                run_predatorctl(&[
                    "rgb",
                    "effect",
                    "set",
                    effect,
                    "--color",
                    color,
                    "--brightness",
                    &brightness.to_string(),
                    "--speed",
                    &speed.to_string(),
                    "--direction",
                    &direction.to_string(),
                ])
            }
            Self::BatteryLimiter(enabled) => {
                run_predatorctl(&["battery", "limiter", toggle(enabled)])
            }
            Self::BootSound(enabled) => {
                run_predatorctl(&["settings", "boot-sound", toggle(enabled)])
            }
            Self::BacklightTimeout(enabled) => {
                run_predatorctl(&["settings", "backlight-timeout", toggle(enabled)])
            }
            Self::LcdOverride(enabled) => {
                run_predatorctl(&["settings", "lcd-override", toggle(enabled)])
            }
            Self::UsbCharging(level) => {
                if !USB_CHARGING_LEVELS.contains(&level) {
                    return Err("USB charging level must be 0, 10, 20 or 30.".into());
                }
                run_predatorctl(&["settings", "usb-charging", "set", &level.to_string()])
            }
        }?;
        Ok(ActionResult { message })
    }
}

pub(super) fn check_lighting(request: &LightingRequest) -> Result<(), String> {
    lighting::validate(request).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_fan_mode(mode: String) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::Fan(&mode).execute()).await
}

#[tauri::command]
pub async fn set_fan_speeds(cpu: u8, gpu: u8) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::FanManual(cpu, gpu).execute()).await
}

#[tauri::command]
pub async fn set_lighting(
    app: AppHandle,
    device: String,
    color: String,
    brightness: u8,
) -> Result<ActionResult, String> {
    blocking_mutation(move || {
        super::lighting_history::execute(&app, Change::Lighting(&device, &color, brightness))
    })
    .await
}

#[tauri::command]
pub async fn set_lighting_zone(
    app: AppHandle,
    zone: u8,
    color: String,
    brightness: u8,
) -> Result<ActionResult, String> {
    blocking_mutation(move || {
        super::lighting_history::execute(&app, Change::LightingZone(zone, &color, brightness))
    })
    .await
}

#[tauri::command]
pub async fn set_lighting_effect(
    app: AppHandle,
    effect: String,
    color: String,
    brightness: u8,
    speed: u8,
    direction: u8,
) -> Result<ActionResult, String> {
    blocking_mutation(move || {
        super::lighting_history::execute(
            &app,
            Change::LightingEffect(&effect, &color, brightness, speed, direction),
        )
    })
    .await
}

#[tauri::command]
pub async fn set_battery_limiter(enabled: bool) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::BatteryLimiter(enabled).execute()).await
}

#[tauri::command]
pub async fn set_boot_sound(enabled: bool) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::BootSound(enabled).execute()).await
}

#[tauri::command]
pub async fn set_backlight_timeout(enabled: bool) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::BacklightTimeout(enabled).execute()).await
}

#[tauri::command]
pub async fn set_lcd_override(enabled: bool) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::LcdOverride(enabled).execute()).await
}

#[tauri::command]
pub async fn set_usb_charging(level: u8) -> Result<ActionResult, String> {
    blocking_mutation(move || Change::UsbCharging(level).execute()).await
}
