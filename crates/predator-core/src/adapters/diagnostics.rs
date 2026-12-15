use super::{battery, device_settings, driver_runtime, performance, rgb, telemetry};
use crate::errors::PredatorResult;

#[derive(Debug)]
pub struct DiagnosticsReport {
    pub model: Option<String>,
    pub bios_version: Option<String>,
    pub kernel: Option<String>,
    pub current_profile: Option<String>,
    pub available_profiles: Option<String>,
    pub acer_rgb_available: bool,
    pub acer_rgb_device_available: bool,
    pub acer_rgbd_active: Option<bool>,
    pub linuwu_sense_loaded: bool,
    pub damx_daemon_active: Option<bool>,
    pub battery_limiter: Option<bool>,
    pub boot_animation_sound: Option<bool>,
    pub backlight_timeout: Option<bool>,
    pub rgb_state: Option<String>,
}

pub fn get_diagnostics_report() -> PredatorResult<DiagnosticsReport> {
    let driver = driver_runtime::get_driver_runtime_status();
    Ok(DiagnosticsReport {
        model: telemetry::read("/sys/class/dmi/id/product_name"),
        bios_version: telemetry::read("/sys/class/dmi/id/bios_version"),
        kernel: telemetry::read("/proc/sys/kernel/osrelease"),
        current_profile: performance::get_current_profile()
            .ok()
            .map(|p| p.to_string()),
        available_profiles: performance::list_available_profiles().ok().map(|profiles| {
            profiles
                .iter()
                .map(|p| p.as_str())
                .collect::<Vec<_>>()
                .join(" ")
        }),
        acer_rgb_available: rgb::executable().is_some(),
        acer_rgb_device_available: rgb::device_available(),
        acer_rgbd_active: driver_runtime::systemd_unit_is_active("acer-rgbd.service"),
        linuwu_sense_loaded: driver.linuwu_sense_loaded,
        damx_daemon_active: driver.damx_daemon_active,
        battery_limiter: battery::get_battery_limiter().ok(),
        boot_animation_sound: device_settings::get_boot_animation_sound().ok(),
        backlight_timeout: device_settings::get_backlight_timeout().ok(),
        rgb_state: rgb::get_rgb_state().ok(),
    })
}
