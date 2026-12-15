use super::{
    display::{PanelRoute, MUX_UNSUPPORTED},
    fan::FanPair,
    fan_curve_runtime::NO_WATCHDOG,
    gate::{Gates, GATED},
    hotkey::PREDATOR_SENSE_KEY_GAP,
    lighting::{BUTTON_BLOCKED, KEYBOARD_EFFECTS, KEYBOARD_ZONES},
    recovery::{HoldStatus, UNKNOWN},
};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ControlSnapshot {
    pub system: System,
    pub telemetry: Telemetry,
    pub performance: Performance,
    pub lighting: Lighting,
    pub power: Power,
    pub runtime: Runtime,
    pub capabilities: Capabilities,
    pub diagnostics: Vec<String>,
    #[serde(default)]
    pub display: Display,
}

/// Read-only observations. Nothing here implies a control exists.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Display {
    /// `integrated` or `discrete`: which GPU owns the connected internal panel.
    /// Not a MUX setting and not evidence of one.
    pub internal_panel_gpu: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct System {
    pub model: Option<String>,
    pub bios_version: Option<String>,
    pub kernel: Option<String>,
    pub os_version: Option<String>,
    pub cpu_model: Option<String>,
    pub gpu_model: Option<String>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub memory_total_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub memory_used_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub storage_total_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub storage_available_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub storage_physical_total_bytes: Option<u64>,
    #[serde(default, deserialize_with = "inventory_or_empty")]
    pub storage_devices: Vec<StorageDevice>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageDevice {
    pub id: String,
    pub model: Option<String>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub total_bytes: Option<u64>,
    pub volumes: Vec<StorageVolume>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageVolume {
    pub id: String,
    pub label: Option<String>,
    pub mount_point: Option<String>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub total_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub used_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub available_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub usage_percent: Option<f64>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Telemetry {
    #[serde(default, deserialize_with = "optional_reading")]
    pub cpu_frequency_mhz: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub cpu_power_watts: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_memory_total_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_memory_used_bytes: Option<u64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_power_watts: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_core_clock_mhz: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_memory_clock_mhz: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub cpu_temperature_c: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_temperature_c: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub cpu_usage_percent: Option<f64>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub gpu_usage_percent: Option<u8>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub battery_percent: Option<u8>,
    pub ac_connected: Option<bool>,
    pub fans: Vec<FanReading>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FanReading {
    pub id: String,
    pub label: String,
    #[serde(default, deserialize_with = "optional_reading")]
    pub rpm: Option<u32>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Performance {
    pub current_profile: Option<String>,
    pub profiles: Vec<PerformanceProfileDto>,
    pub fan_mode: Option<String>,
    pub fan_modes: Vec<String>,
    /// Setting reported by the driver, not a measured speed.
    #[serde(default, deserialize_with = "optional_reading")]
    pub fan_speed: Option<FanPair>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceProfileDto {
    pub id: String,
    pub label: String,
    pub is_current: bool,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Lighting {
    pub devices: Vec<LightingDevice>,
    pub raw_state: Option<String>,
    #[serde(default)]
    pub zones: Vec<u8>,
    #[serde(default)]
    pub effects: Vec<String>,
    /// Always empty. Single-LED animation is blocked.
    #[serde(default)]
    pub lid_effects: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LightingDevice {
    pub id: String,
    pub label: String,
    pub available: bool,
    pub reason: Option<String>,
    pub color: Option<String>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub brightness: Option<u8>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Power {
    pub battery_limiter: Option<bool>,
    pub boot_sound: Option<bool>,
    pub backlight_timeout: Option<bool>,
    #[serde(default)]
    pub lcd_override: Option<bool>,
    #[serde(default, deserialize_with = "optional_reading")]
    pub usb_charging: Option<u8>,
    /// Read only. Never written by a preset, reapply or any automation.
    #[serde(default)]
    pub battery_calibration: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Runtime {
    pub linuwu_loaded: bool,
    pub platform_profile_available: bool,
    #[serde(default)]
    pub platform_profile_usable: bool,
    pub nitro_sense_available: bool,
    pub acer_rgb_available: bool,
    pub acer_rgb_device_available: bool,
    pub acer_rgbd_active: Option<bool>,
    pub damx_daemon_active: Option<bool>,
    #[serde(default)]
    pub predator_sense_available: bool,
    /// Metadata match only. No report has been exchanged.
    #[serde(default)]
    pub ene_rgb_available: Option<bool>,
    /// A lifecycle marker or uncertain state check blocks every write.
    #[serde(default = "blocked_by_default")]
    pub mutation_hold: bool,
    #[serde(default)]
    pub hold_status: HoldStatus,
    /// Metadata match for the Acer EC HID device 1025:174B. Not opened.
    #[serde(default)]
    pub hotkey_device_available: Option<bool>,
    /// The WMI hotkey input device exists. Its key mapping is unverified.
    #[serde(default)]
    pub wmi_hotkeys_available: bool,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    pub performance_profile: Capability,
    pub fan_mode: Capability,
    pub lighting: Capability,
    pub battery_limiter: Capability,
    pub boot_sound: Capability,
    pub backlight_timeout: Capability,
    #[serde(default)]
    pub fan_manual: Capability,
    #[serde(default)]
    pub fan_curve: Capability,
    #[serde(default)]
    pub fan_curve_preview: Capability,
    #[serde(default)]
    pub lcd_override: Capability,
    #[serde(default)]
    pub usb_charging: Capability,
    /// Cover logo static color only.
    #[serde(default)]
    pub lid_lighting: Capability,
    /// Explicit target probe for the cover logo and the lighting button.
    #[serde(default)]
    pub lighting_probe: Capability,
    #[serde(default)]
    pub battery_calibration: Capability,
    /// Always unavailable. No documented interface.
    #[serde(default)]
    pub gpu_mux: Capability,
    /// Read-only consumer of the physical mode key report.
    #[serde(default)]
    pub mode_key: Capability,
    /// The external compositor shortcut does not grant an in-app capability.
    #[serde(default)]
    pub predator_sense_key: Capability,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Capability {
    pub available: bool,
    pub reason: Option<String>,
}

impl Capability {
    pub fn from_reason(reason: Option<&str>) -> Self {
        Self {
            available: reason.is_none(),
            reason: reason.map(str::to_owned),
        }
    }
}

pub const FAN_CURVE_UNSUPPORTED: &str = NO_WATCHDOG;
pub const RGB_UNSUPPORTED: &str = "No verified report exists for this lighting target.";
pub const USB_CHARGING_LEVELS: [u8; 4] = [0, 10, 20, 30];

pub const HOLD_REASON: &str = crate::process::HOLD;

// External data cannot offer a control that this build has gated off.
fn require(capability: &mut Capability, gate: bool, prerequisites: bool, missing: &str) {
    require_reason(capability, (!gate).then_some(GATED), prerequisites, missing);
}

fn blocked_by_default() -> bool {
    true
}

fn require_reason(
    capability: &mut Capability,
    refusal: Option<&str>,
    prerequisites: bool,
    missing: &str,
) {
    if let Some(refusal) = refusal {
        let reported = (!capability.available)
            .then(|| capability.reason.take())
            .flatten();
        *capability = Capability::from_reason(Some(reported.as_deref().unwrap_or(refusal)));
    } else if capability.available && !prerequisites {
        *capability = Capability::from_reason(Some(missing));
    }
}

pub fn validate_fan_argument(mode: &str) -> Result<(), String> {
    if !mode.starts_with(|c: char| c.is_ascii_lowercase())
        || mode.len() > 32
        || !mode.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
    {
        return Err("Invalid fan mode.".into());
    }
    Ok(())
}

// A single negative, oversized or malformed reading should not
// discard the other channels of a mixed-version snapshot.
fn optional_reading<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Reading<T> {
        Value(T),
        Invalid(serde::de::IgnoredAny),
    }
    Ok(match Reading::deserialize(deserializer)? {
        Reading::Value(value) => Some(value),
        Reading::Invalid(_) => None,
    })
}

// The CLI transport bounds the entire document. An incompatible extension
// must not discard the root filesystem or the lifecycle status.
fn inventory_or_empty<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<Vec<StorageDevice>, D::Error> {
    Ok(optional_reading::<D, Vec<StorageDevice>>(d)?.unwrap_or_default())
}

const MAX_BYTES: u64 = (1 << 53) - 1;
const MAX_DISKS: usize = 32;
const MAX_VOLUMES: usize = 64;

fn valid_text(value: &str, limit: usize) -> bool {
    !value.trim().is_empty() && value.len() <= limit && !value.chars().any(char::is_control)
}

fn valid_id(value: &str) -> bool {
    (1..=64).contains(&value.len())
        && value
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}

impl System {
    fn validate_inventory(&mut self) {
        let mut ids = std::collections::HashSet::new();
        let disks = &mut self.storage_devices;
        if disks.len() > MAX_DISKS
            || disks.iter().map(|d| d.volumes.len()).sum::<usize>() > MAX_VOLUMES
            || disks.iter().any(|d| {
                !valid_id(&d.id)
                    || !ids.insert(&d.id)
                    || d.volumes
                        .iter()
                        .any(|v| !valid_id(&v.id) || !ids.insert(&v.id))
            })
        {
            disks.clear();
        }
        let mut physical = Some(0u64);
        for disk in disks {
            disk.model = disk.model.take().filter(|s| valid_text(s, 128));
            disk.total_bytes = disk.total_bytes.filter(|n| (1..=MAX_BYTES).contains(n));
            physical = physical.and_then(|sum| sum.checked_add(disk.total_bytes?));
            for v in &mut disk.volumes {
                v.label = v.label.take().filter(|s| valid_text(s, 128));
                v.mount_point = v
                    .mount_point
                    .take()
                    .filter(|s| s.starts_with('/') && valid_text(s, 256));
                v.total_bytes = v
                    .total_bytes
                    .filter(|n| *n > 0 && *n <= disk.total_bytes.unwrap_or(MAX_BYTES));
                let total = v.total_bytes.filter(|_| v.mount_point.is_some());
                v.used_bytes = v.used_bytes.filter(|n| total.is_some_and(|t| *n <= t));
                v.available_bytes = v.available_bytes.filter(|n| total.is_some_and(|t| *n <= t));
                if let (Some(t), Some(u), Some(a)) = (total, v.used_bytes, v.available_bytes) {
                    if u + a > t {
                        v.used_bytes = None;
                        v.available_bytes = None;
                    }
                }
                v.usage_percent = v.usage_percent.filter(|p| {
                    (0.0..=100.0).contains(p)
                        && total
                            .zip(v.used_bytes)
                            .is_some_and(|(t, u)| (p - (100.0 * u as f64 / t as f64)).abs() < 0.51)
                });
            }
        }
        self.storage_physical_total_bytes = self
            .storage_physical_total_bytes
            .filter(|n| (1..=MAX_BYTES).contains(n) && Some(*n) == physical);
    }
}

impl ControlSnapshot {
    pub fn validated(self) -> Self {
        self.validated_with(Gates::compiled())
    }

    pub fn validated_with(mut self, gates: Gates) -> Self {
        use super::{performance::PerformanceProfile, rgb::RgbDevice};
        let t = &mut self.telemetry;
        for reading in [&mut t.cpu_temperature_c, &mut t.gpu_temperature_c] {
            *reading = reading.filter(|value| (-50.0..=150.0).contains(value));
        }
        t.cpu_usage_percent = t.cpu_usage_percent.filter(|v| (0.0..=100.0).contains(v));
        t.gpu_usage_percent = t.gpu_usage_percent.filter(|v| *v <= 100);
        t.battery_percent = t.battery_percent.filter(|v| *v <= 100);
        for v in [
            &mut t.cpu_frequency_mhz,
            &mut t.gpu_core_clock_mhz,
            &mut t.gpu_memory_clock_mhz,
        ] {
            *v = v.filter(|n| *n > 0.0 && *n <= 50_000.0);
        }
        for v in [&mut t.gpu_power_watts, &mut t.cpu_power_watts] {
            *v = v.filter(|n| (0.0..=2_000.0).contains(n));
        }
        t.gpu_memory_total_bytes = t
            .gpu_memory_total_bytes
            .filter(|n| (1..=(1u64 << 40)).contains(n));
        t.gpu_memory_used_bytes = t
            .gpu_memory_used_bytes
            .filter(|n| t.gpu_memory_total_bytes.is_some_and(|size| *n <= size));
        t.fans.truncate(32);
        let system = &mut self.system;
        system.validate_inventory();
        for (total, part) in [
            (
                &mut system.memory_total_bytes,
                &mut system.memory_used_bytes,
            ),
            (
                &mut system.storage_total_bytes,
                &mut system.storage_available_bytes,
            ),
        ] {
            *total = total.filter(|v| (1..=9_007_199_254_740_991).contains(v));
            *part = part.filter(|v| total.is_some_and(|size| *v <= size));
        }
        self.power.usb_charging = self
            .power
            .usb_charging
            .filter(|v| USB_CHARGING_LEVELS.contains(v));
        self.performance.fan_speed = self.performance.fan_speed.filter(|v| v.is_valid());

        let runtime = &self.runtime;
        // Two sense directories at once is a conflict, never a choice.
        let sense = runtime.linuwu_loaded
            && (runtime.nitro_sense_available != runtime.predator_sense_available);
        let predator = sense && runtime.predator_sense_available;
        let sense_gate = !runtime.predator_sense_available || gates.settings;

        let caps = &mut self.capabilities;
        require(
            &mut caps.fan_mode,
            gates.fan,
            predator && self.performance.fan_speed.is_some(),
            "Missing validated fan or driver information.",
        );
        let fan_mode_available = caps.fan_mode.available;
        require(
            &mut caps.fan_manual,
            gates.fan_manual,
            fan_mode_available,
            "Manual mode needs the validated fan interface.",
        );
        caps.fan_curve = Capability::from_reason(Some(FAN_CURVE_UNSUPPORTED));
        require(&mut caps.fan_curve_preview, gates.fan_curve, true, GATED);
        require_reason(
            &mut caps.lighting,
            gates.lighting_refusal(false),
            runtime.ene_rgb_available == Some(true),
            "Missing the expected keyboard controller.",
        );
        for capability in [&mut caps.lid_lighting, &mut caps.lighting_probe] {
            require_reason(
                capability,
                gates.lighting_refusal(true),
                runtime.ene_rgb_available == Some(true),
                "Missing the expected lighting controller.",
            );
        }
        require(
            &mut caps.battery_calibration,
            gates.battery_calibration,
            predator && self.power.battery_calibration.is_some(),
            "Missing validated calibration or driver information.",
        );
        caps.gpu_mux = Capability::from_reason(Some(MUX_UNSUPPORTED));
        require(
            &mut caps.mode_key,
            gates.hotkeys,
            runtime.hotkey_device_available == Some(true),
            "Acer EC HID device 1025:174B unconfirmed.",
        );
        caps.predator_sense_key = Capability::from_reason(Some(PREDATOR_SENSE_KEY_GAP));
        self.display.internal_panel_gpu = self
            .display
            .internal_panel_gpu
            .take()
            .filter(|v| PanelRoute::parse(v).is_some());
        for (capability, state) in [
            (&mut caps.battery_limiter, self.power.battery_limiter),
            (&mut caps.boot_sound, self.power.boot_sound),
            (&mut caps.backlight_timeout, self.power.backlight_timeout),
        ] {
            require(
                capability,
                sense_gate,
                sense && state.is_some(),
                "Missing validated setting or driver information.",
            );
        }
        for (capability, known) in [
            (&mut caps.lcd_override, self.power.lcd_override.is_some()),
            (&mut caps.usb_charging, self.power.usb_charging.is_some()),
        ] {
            require(
                capability,
                gates.settings,
                predator && known,
                "Missing validated setting or driver information.",
            );
        }

        if predator && self.power.battery_calibration != Some(false) {
            caps.battery_limiter = Capability::from_reason(Some(
                "Predator limiter changes require confirmed idle calibration.",
            ));
        }
        let status = runtime.hold_status.reconcile(runtime.mutation_hold);
        self.runtime.hold_status = status;
        self.runtime.mutation_hold = status.blocked();
        if status.blocked() {
            for capability in [
                &mut caps.performance_profile,
                &mut caps.fan_mode,
                &mut caps.fan_manual,
                &mut caps.lighting,
                &mut caps.lid_lighting,
                &mut caps.lighting_probe,
                &mut caps.battery_limiter,
                &mut caps.boot_sound,
                &mut caps.backlight_timeout,
                &mut caps.lcd_override,
                &mut caps.usb_charging,
                &mut caps.battery_calibration,
            ] {
                *capability = Capability::from_reason(Some(if status == HoldStatus::Unknown {
                    UNKNOWN
                } else {
                    HOLD_REASON
                }));
            }
        }

        let lighting = &mut self.lighting;
        lighting.raw_state = None;
        let mut seen_devices = Vec::new();
        lighting.devices.retain_mut(|device| {
            let Ok(id) = device.id.parse::<RgbDevice>() else {
                return false;
            };
            if seen_devices.contains(&id) {
                return false;
            }
            seen_devices.push(id);
            let control = match id {
                RgbDevice::Keyboard => Some(&caps.lighting),
                RgbDevice::Lid => Some(&caps.lid_lighting),
                RgbDevice::Button => None,
            };
            device.available =
                device.available && control.is_some_and(|capability| capability.available);
            device.reason = if device.available {
                None
            } else {
                match control {
                    Some(capability) => capability.reason.clone().or(device.reason.take()),
                    None => Some(BUTTON_BLOCKED.into()),
                }
            };
            // No readback exists for lighting, so no value is an actual state.
            device.brightness = None;
            device.color = None;
            true
        });
        if caps.lighting.available {
            lighting.zones.retain(|zone| KEYBOARD_ZONES.contains(zone));
            lighting
                .effects
                .retain(|effect| KEYBOARD_EFFECTS.contains(&effect.as_str()));
        } else {
            lighting.zones.clear();
            lighting.effects.clear();
        }
        lighting.lid_effects.clear();

        let p = &mut self.performance;
        p.fan_mode = p.fan_speed.map(|pair| pair.mode().to_owned());
        p.fan_modes = if caps.fan_mode.available {
            vec!["auto".into(), "max".into()]
        } else {
            vec![]
        };
        p.current_profile = p
            .current_profile
            .take()
            .filter(|v| v.parse::<PerformanceProfile>().is_ok());
        let reported_choices = p.profiles.len();
        let mut seen = Vec::new();
        p.profiles.retain_mut(|row| {
            let Ok(id) = row.id.parse::<PerformanceProfile>() else {
                return false;
            };
            if seen.contains(&id) {
                return false;
            }
            seen.push(id);
            row.label = id.friendly_name().into();
            row.is_current = p.current_profile.as_ref() == Some(&row.id);
            true
        });
        if caps.performance_profile.available {
            let refusal = if !predator
                || !self.runtime.platform_profile_available
                || !self.runtime.platform_profile_usable
                || p.profiles.len() != reported_choices
                || !p.profiles.iter().any(|r| r.is_current)
            {
                Some("Missing validated Acer provider, current profile or exact choices.")
            } else if self.telemetry.ac_connected != Some(true) {
                Some("Profile changes require confirmed AC power.")
            } else if p.fan_speed != Some(FanPair::AUTO) {
                Some(
                    "Confirm Auto fans first. Quiet and Eco request Auto before changing profiles.",
                )
            } else {
                None
            };
            caps.performance_profile = Capability::from_reason(refusal);
        }
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn snapshot() -> serde_json::Value {
        let unavailable = json!({"available":false,"reason":"Unavailable"});
        let value = json!({
            "system":{"model":null,"biosVersion":null,"kernel":null,"osVersion":null,"cpuModel":null,"gpuModel":null,
            "memoryTotalBytes":null,"memoryUsedBytes":null,"storageTotalBytes":null,"storageAvailableBytes":null},
            "telemetry":{"cpuTemperatureC":45.5,"gpuTemperatureC":null,"cpuUsagePercent":null,"gpuUsagePercent":null,
            "batteryPercent":0,"acConnected":false,"fans":[{"id":"hwmon1-fan1","label":"CPU","rpm":null}]},
            "performance":{"currentProfile":"quiet","profiles":[{"id":"quiet","label":"Quiet","isCurrent":true}],
            "fanMode":null,"fanModes":[],"fanSpeed":null},
            "lighting":{"devices":[],"rawState":null,"zones":[],"effects":[],"lidEffects":[]},
            "power":{"batteryLimiter":null,"bootSound":null,"backlightTimeout":null,"lcdOverride":null,"usbCharging":null,
            "batteryCalibration":null},
            "runtime":{"linuwuLoaded":false,"platformProfileAvailable":true,"platformProfileUsable":false,"nitroSenseAvailable":false,
            "acerRgbAvailable":false,"acerRgbDeviceAvailable":false,"acerRgbdActive":false,"damxDaemonActive":false,
            "predatorSenseAvailable":false,"eneRgbAvailable":false,"mutationHold":false,"holdStatus":"clear",
            "hotkeyDeviceAvailable":false,"wmiHotkeysAvailable":false},
            "capabilities":{"performanceProfile":unavailable,"fanMode":unavailable,"lighting":unavailable,
            "batteryLimiter":unavailable,"bootSound":unavailable,"backlightTimeout":unavailable,
            "fanManual":unavailable,"fanCurve":unavailable,"fanCurvePreview":unavailable,"lcdOverride":unavailable,"usbCharging":unavailable,
            "lidLighting":unavailable,"lightingProbe":unavailable,"batteryCalibration":unavailable,
            "gpuMux":unavailable,"modeKey":unavailable,"predatorSenseKey":unavailable},
            "diagnostics":[],
            "display":{"internalPanelGpu":null}
        });
        value
    }

    /// The round 4A contract, before any round 4B key existed.
    fn legacy() -> serde_json::Value {
        let mut value = snapshot();
        value.as_object_mut().unwrap().remove("display");
        value["lighting"]
            .as_object_mut()
            .unwrap()
            .remove("lidEffects");
        value["power"]
            .as_object_mut()
            .unwrap()
            .remove("batteryCalibration");
        for key in [
            "mutationHold",
            "holdStatus",
            "hotkeyDeviceAvailable",
            "wmiHotkeysAvailable",
        ] {
            value["runtime"].as_object_mut().unwrap().remove(key);
        }
        for key in [
            "fanCurvePreview",
            "lidLighting",
            "lightingProbe",
            "batteryCalibration",
            "gpuMux",
            "modeKey",
            "predatorSenseKey",
        ] {
            value["capabilities"].as_object_mut().unwrap().remove(key);
        }
        value
    }

    fn parse(data: serde_json::Value, gates: Gates) -> ControlSnapshot {
        serde_json::from_value::<ControlSnapshot>(data)
            .unwrap()
            .validated_with(gates)
    }

    #[test]
    fn malformed_channels_do_not_enable_controls_or_hide_other_readings() {
        let mut data = snapshot();
        data["telemetry"]["gpuTemperatureC"] = json!(999);
        data["telemetry"]["cpuUsagePercent"] = json!(-0.1);
        data["telemetry"]["gpuUsagePercent"] = json!(101);
        data["telemetry"]["batteryPercent"] = json!(999);
        data["telemetry"]["fans"][0]["rpm"] = json!(-1);
        data["system"]["memoryTotalBytes"] = json!(50);
        data["system"]["memoryUsedBytes"] = json!(51);
        data["lighting"]["devices"] = json!([{"id":"all","label":"other","available":true},
            {"id":"lid","label":"lid","available":true,"brightness":101,"color":"bad"}]);
        data["performance"]["profiles"][0]["id"] = json!("unknown");
        for name in ["performanceProfile", "fanMode", "lighting", "bootSound"] {
            data["capabilities"][name]["available"] = json!(true);
        }
        let s = parse(data, Gates::NONE);
        assert_eq!(s.telemetry.cpu_temperature_c, Some(45.5));
        assert_eq!(s.telemetry.ac_connected, Some(false));
        assert_eq!(s.system.memory_total_bytes, Some(50));
        assert!(s.system.memory_used_bytes.is_none() && s.telemetry.gpu_temperature_c.is_none());
        assert!(s.telemetry.cpu_usage_percent.is_none() && s.telemetry.gpu_usage_percent.is_none());
        assert!(s.telemetry.battery_percent.is_none() && s.telemetry.fans[0].rpm.is_none());
        assert_eq!(s.lighting.devices.len(), 1);
        let lid = &s.lighting.devices[0];
        assert!(!lid.available && lid.color.is_none() && lid.brightness.is_none());
        assert!(!s.capabilities.lighting.available && !s.capabilities.fan_mode.available);
        assert!(
            !s.capabilities.boot_sound.available && !s.capabilities.performance_profile.available
        );
        assert!(s.performance.profiles.is_empty());
        assert_eq!(s.performance.current_profile.as_deref(), Some("quiet"));
    }

    #[test]
    fn partial_snapshot_preserves_contract_keys_and_nulls() {
        let mut value = snapshot();
        let parsed: ControlSnapshot = serde_json::from_value(value.clone()).unwrap();
        value["system"]["storagePhysicalTotalBytes"] = json!(null);
        value["system"]["storageDevices"] = json!([]);
        for key in [
            "cpuFrequencyMhz",
            "cpuPowerWatts",
            "gpuMemoryTotalBytes",
            "gpuMemoryUsedBytes",
            "gpuPowerWatts",
            "gpuCoreClockMhz",
            "gpuMemoryClockMhz",
        ] {
            value["telemetry"][key] = json!(null);
        }
        assert_eq!(serde_json::to_value(parsed).unwrap(), value);
    }

    #[test]
    fn invalid_inventory_and_gpu_pairs_are_isolated() {
        let mut data = snapshot();
        let disk = json!({"id":"disk","totalBytes":200,"volumes":[
            {"id":"one","mountPoint":"/","totalBytes":100,"usedBytes":60,"availableBytes":50,"usagePercent":60},
            {"id":"two","mountPoint":null,"totalBytes":50,"usedBytes":0,"availableBytes":50,"usagePercent":0}]});
        data["system"]["storageDevices"] = json!([disk]);
        data["system"]["storagePhysicalTotalBytes"] = json!(400);
        data["telemetry"]["gpuMemoryTotalBytes"] = json!(500);
        data["telemetry"]["gpuMemoryUsedBytes"] = json!(501);
        data["telemetry"]["cpuFrequencyMhz"] = json!("NaN");
        let mut s = parse(data.clone(), Gates::NONE);
        assert_eq!(s.telemetry.gpu_memory_used_bytes, None);
        assert_eq!(s.telemetry.cpu_frequency_mhz, None);
        assert_eq!(s.system.storage_physical_total_bytes, None);
        for v in &s.system.storage_devices[0].volumes {
            assert!(
                v.used_bytes.is_none() && v.available_bytes.is_none() && v.usage_percent.is_none()
            );
        }
        s.telemetry.gpu_power_watts = Some(f64::INFINITY);
        assert!(s.validated().telemetry.gpu_power_watts.is_none());
        for invalid in [json!([disk, disk]), json!([{"volumes":false}]), json!(null)] {
            data["system"]["storageDevices"] = invalid;
            let parsed = parse(data.clone(), Gates::ALL);
            assert!(parsed.system.storage_devices.is_empty());
            assert_eq!(parsed.telemetry.gpu_memory_total_bytes, Some(500));
        }
    }

    #[test]
    fn oversized_collections_and_invalid_mounts_cannot_inflate_totals() {
        let mut data = snapshot();
        let rows: Vec<_> = (0..=MAX_DISKS)
            .map(|i| json!({"id":format!("disk-{i}"),"totalBytes":1,"volumes":[]}))
            .collect();
        data["system"]["storageDevices"] = json!(rows);
        data["system"]["storagePhysicalTotalBytes"] = json!(rows.len());
        let system = parse(data.clone(), Gates::NONE).system;
        assert!(system.storage_devices.is_empty() && system.storage_physical_total_bytes.is_none());
        data["system"]["storageDevices"] = json!([{"id":"disk","totalBytes":1,"volumes":[
            {"id":"vol","mountPoint":"relative","totalBytes":1,"usedBytes":1,"availableBytes":0,"usagePercent":100}]}]);
        data["system"]["storagePhysicalTotalBytes"] = json!(1);
        let system = parse(data, Gates::NONE).system;
        assert_eq!(system.storage_physical_total_bytes, Some(1));
        assert!(system.storage_devices[0].volumes[0].usage_percent.is_none());
    }

    fn candidate() -> serde_json::Value {
        let mut data = snapshot();
        data["runtime"]["linuwuLoaded"] = json!(true);
        data["runtime"]["predatorSenseAvailable"] = json!(true);
        data["runtime"]["eneRgbAvailable"] = json!(true);
        data["performance"]["fanSpeed"] = json!({"cpu":60,"gpu":70});
        data["power"] = json!({"batteryLimiter":true,"bootSound":false,"backlightTimeout":true,
            "lcdOverride":false,"usbCharging":20});
        data["lighting"] = json!({"devices":[{"id":"keyboard","label":"Keyboard","available":true,
            "reason":null,"color":"#ffffff","brightness":50}],"rawState":"x",
            "zones":[1,2,3,4,9],"effects":["wave","unknown"]});
        for name in [
            "fanMode",
            "fanManual",
            "fanCurve",
            "fanCurvePreview",
            "lighting",
            "batteryLimiter",
            "bootSound",
            "backlightTimeout",
            "lcdOverride",
            "usbCharging",
        ] {
            data["capabilities"][name] = json!({"available":true,"reason":null});
        }
        data
    }

    #[test]
    fn gates_off_cannot_be_overridden_by_reported_data() {
        let s = parse(candidate(), Gates::NONE);
        let c = &s.capabilities;
        for cap in [
            &c.fan_mode,
            &c.fan_manual,
            &c.fan_curve,
            &c.fan_curve_preview,
            &c.lighting,
            &c.battery_limiter,
            &c.boot_sound,
            &c.backlight_timeout,
            &c.lcd_override,
            &c.usb_charging,
        ] {
            assert!(!cap.available && cap.reason.is_some());
        }
        assert!(s.performance.fan_modes.is_empty());
        assert_eq!(s.performance.fan_mode.as_deref(), Some("manual"));
        assert!(s.lighting.zones.is_empty() && s.lighting.effects.is_empty());
        assert!(!s.lighting.devices[0].available);
    }

    #[test]
    fn validated_candidates_keep_lighting_state_unknown() {
        let s = parse(candidate(), Gates::ALL);
        let c = &s.capabilities;
        assert!(c.fan_mode.available && c.fan_manual.available && !c.fan_curve.available);
        assert!(c.lcd_override.available && c.usb_charging.available);
        assert!(c.fan_curve_preview.available);
        assert_eq!(s.lighting.zones, vec![1, 2, 3, 4]);
        assert_eq!(s.lighting.effects, vec!["wave"]);
        let keyboard = &s.lighting.devices[0];
        assert!(keyboard.available && keyboard.color.is_none() && keyboard.brightness.is_none());
        assert!(s.lighting.raw_state.is_none());
    }

    #[test]
    fn limiter_needs_confirmed_idle_except_on_nitro() {
        for state in [Some(true), None, Some(false)] {
            let mut v = extended();
            v["power"]["batteryCalibration"] = json!(state);
            assert_eq!(
                parse(v.clone(), Gates::ALL)
                    .capabilities
                    .battery_limiter
                    .available,
                state == Some(false)
            );
            v["runtime"]["predatorSenseAvailable"] = json!(false);
            v["runtime"]["nitroSenseAvailable"] = json!(true);
            v["power"]["batteryCalibration"] = json!(null);
            assert!(parse(v, Gates::NONE).capabilities.battery_limiter.available);
        }
    }
    #[test]
    fn conflicting_sense_directories_disable_every_attribute() {
        let mut data = candidate();
        data["runtime"]["nitroSenseAvailable"] = json!(true);
        let c = parse(data, Gates::ALL).capabilities;
        assert!(!c.fan_mode.available && !c.fan_manual.available);
        assert!(!c.battery_limiter.available && !c.lcd_override.available);
    }

    #[test]
    fn older_snapshots_still_parse_with_new_controls_closed() {
        let s = parse(legacy(), Gates::ALL);
        let c = &s.capabilities;
        for cap in [
            &c.lid_lighting,
            &c.lighting_probe,
            &c.battery_calibration,
            &c.gpu_mux,
            &c.mode_key,
            &c.predator_sense_key,
        ] {
            assert!(!cap.available);
        }
        assert!(
            s.runtime.mutation_hold
                && s.runtime.hold_status == HoldStatus::Unknown
                && s.display.internal_panel_gpu.is_none()
        );
    }

    fn extended() -> serde_json::Value {
        let mut data = candidate();
        data["power"]["batteryCalibration"] = json!(false);
        data["runtime"]["hotkeyDeviceAvailable"] = json!(true);
        data["display"] = json!({"internalPanelGpu":"discrete"});
        data["lighting"]["devices"] = json!([
            {"id":"keyboard","label":"Keyboard","available":true,"reason":null,"color":null,"brightness":null},
            {"id":"lid","label":"Cover logo","available":true,"reason":null,"color":"#fff","brightness":9},
            {"id":"button","label":"Lighting button","available":true,"reason":null,"color":null,"brightness":null},
            {"id":"lid","label":"Duplicate","available":true,"reason":null,"color":null,"brightness":null}]);
        data["lighting"]["lidEffects"] = json!(["neon", "wave", "breathing"]);
        for name in [
            "lidLighting",
            "lightingProbe",
            "batteryCalibration",
            "gpuMux",
            "modeKey",
            "predatorSenseKey",
        ] {
            data["capabilities"][name] = json!({"available":true,"reason":null});
        }
        data
    }

    #[test]
    fn new_controls_follow_their_own_gates() {
        let s = parse(extended(), Gates::ALL);
        let c = &s.capabilities;
        assert!(c.lid_lighting.available && c.lighting_probe.available);
        assert!(c.battery_calibration.available && c.mode_key.available);
        assert!(!c.gpu_mux.available && !c.predator_sense_key.available);
        assert_eq!(c.gpu_mux.reason.as_deref(), Some(MUX_UNSUPPORTED));
        assert!(s.lighting.lid_effects.is_empty());
        assert_eq!(s.lighting.devices.len(), 3);
        let button = &s.lighting.devices[2];
        assert!(!button.available && button.reason.as_deref() == Some(BUTTON_BLOCKED));
        let lid = &s.lighting.devices[1];
        assert!(lid.available && lid.color.is_none() && lid.brightness.is_none());
        assert_eq!(s.display.internal_panel_gpu.as_deref(), Some("discrete"));

        let s = parse(extended(), Gates::NONE);
        let c = &s.capabilities;
        for cap in [
            &c.lid_lighting,
            &c.lighting_probe,
            &c.battery_calibration,
            &c.mode_key,
        ] {
            assert!(!cap.available && cap.reason.is_some());
        }
        assert!(s.lighting.lid_effects.is_empty());
    }

    #[test]
    fn lighting_without_the_compile_interlock_stays_closed() {
        let gates = Gates {
            ene_validation: false,
            ..Gates::ALL
        };
        let s = parse(extended(), gates);
        let c = &s.capabilities;
        for cap in [&c.lighting, &c.lid_lighting, &c.lighting_probe] {
            assert_eq!(
                cap.reason.as_deref(),
                Some(crate::domain::gate::ENE_INTERLOCK)
            );
        }
        assert!(s.lighting.zones.is_empty() && s.lighting.lid_effects.is_empty());
        assert!(s.lighting.devices.iter().all(|device| !device.available));
        // Keyboard alone stays open when only the target gate is missing.
        let gates = Gates {
            lighting_targets: false,
            ..Gates::ALL
        };
        let c = parse(extended(), gates).capabilities;
        assert!(c.lighting.available && !c.lid_lighting.available && !c.lighting_probe.available);
    }

    #[test]
    fn profile_capability_rechecks_provider_choices_ac_fans_and_hold() {
        let mut data = extended();
        data["capabilities"]["performanceProfile"] = json!({"available":true,"reason":null});
        data["runtime"]["platformProfileUsable"] = json!(true);
        data["telemetry"]["acConnected"] = json!(true);
        data["performance"]["fanSpeed"] = json!(FanPair::AUTO);
        assert!(
            parse(data.clone(), Gates::NONE)
                .capabilities
                .performance_profile
                .available
        );
        for (group, key, value) in [
            ("runtime", "platformProfileUsable", json!(false)),
            ("runtime", "holdStatus", json!("held")),
            ("performance", "currentProfile", json!("balanced")),
            ("performance", "fanSpeed", json!(FanPair::MAX)),
            ("telemetry", "acConnected", json!(null)),
            ("telemetry", "acConnected", json!(false)),
        ] {
            let mut bad = data.clone();
            bad[group][key] = value;
            assert!(
                !parse(bad, Gates::ALL)
                    .capabilities
                    .performance_profile
                    .available
            );
        }
    }
    #[test]
    fn nitro_domain_with_ac_and_auto_fans_still_blocks_profile_changes() {
        let mut data = extended();
        data["capabilities"]["performanceProfile"] = json!({"available":true,"reason":null});
        data["runtime"]["platformProfileUsable"] = json!(true);
        data["telemetry"]["acConnected"] = json!(true);
        data["performance"]["fanSpeed"] = json!(FanPair::AUTO);
        data["runtime"]["predatorSenseAvailable"] = json!(false);
        data["runtime"]["nitroSenseAvailable"] = json!(true);
        let c = parse(data, Gates::ALL).capabilities;
        assert!(!c.performance_profile.available);
        assert_eq!(
            c.performance_profile.reason.as_deref(),
            Some("Missing validated Acer provider, current profile or exact choices.")
        );
    }

    #[test]
    fn unknown_or_missing_status_overrides_legacy_false() {
        let mut missing = extended();
        missing["runtime"]
            .as_object_mut()
            .unwrap()
            .remove("mutationHold");
        assert!(parse(missing, Gates::ALL).runtime.mutation_hold);
        for status in [None, Some("unknown"), Some("unexpected")] {
            let mut data = extended();
            data["runtime"]
                .as_object_mut()
                .unwrap()
                .remove("holdStatus");
            if let Some(value) = status {
                data["runtime"]["holdStatus"] = json!(value);
            }
            let s = parse(data, Gates::ALL);
            assert!(s.runtime.mutation_hold);
            assert_eq!(s.runtime.hold_status, HoldStatus::Unknown);
            for cap in [
                s.capabilities.fan_mode,
                s.capabilities.battery_calibration,
                s.capabilities.performance_profile,
                s.capabilities.lighting_probe,
            ] {
                assert!(!cap.available && cap.reason.as_deref() == Some(UNKNOWN));
            }
        }
    }
    #[test]
    fn a_reported_hold_closes_every_write() {
        let mut data = extended();
        data["runtime"]["mutationHold"] = json!(true);
        data["runtime"]["holdStatus"] = json!("held");
        let s = parse(data, Gates::ALL);
        let c = &s.capabilities;
        for cap in [
            &c.performance_profile,
            &c.fan_mode,
            &c.fan_manual,
            &c.lighting,
            &c.lid_lighting,
            &c.lighting_probe,
            &c.battery_limiter,
            &c.boot_sound,
            &c.backlight_timeout,
            &c.lcd_override,
            &c.usb_charging,
            &c.battery_calibration,
        ] {
            assert!(!cap.available && cap.reason.as_deref() == Some(HOLD_REASON));
        }
        assert!(s.performance.fan_modes.is_empty());
        assert!(s.lighting.devices.iter().all(|device| !device.available));
    }

    #[test]
    fn unknown_panel_routes_are_dropped() {
        let mut data = snapshot();
        data["display"]["internalPanelGpu"] = json!("mux");
        assert!(parse(data, Gates::ALL).display.internal_panel_gpu.is_none());
    }
}
