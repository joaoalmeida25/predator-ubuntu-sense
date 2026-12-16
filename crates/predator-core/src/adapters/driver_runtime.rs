use std::{fs, os::unix::fs::PermissionsExt, path::Path};

pub use super::performance::{PLATFORM_PROFILE_CHOICES_PATH, PLATFORM_PROFILE_PATH};
use super::sense;
use crate::{domain::fan::FanPair, errors::PredatorResult, process::run};
pub const LINUWU_SENSE_MODULE_PATH: &str = "/sys/module/linuwu_sense";
pub const PLATFORM_PROFILE_MODULE_PATH: &str = "/sys/module/platform_profile";
pub const DAMX_DAEMON_SERVICE: &str = "damx-daemon.service";

const LINUWU_SENSE_MODPROBE_ARGS: [&str; 2] = ["linuwu_sense", "predator_v4=1"];

#[derive(Debug, Clone, Copy)]
pub enum DriverRuntimeFeature {
    PerformanceProfile,
    DeviceSettings,
}

#[derive(Debug, Clone)]
pub struct DriverRuntimeStatus {
    pub linuwu_sense_loaded: bool,
    pub platform_profile_module_loaded: bool,
    pub platform_profile_usable: bool,
    pub platform_profile_available: bool,
    pub platform_profile_choices_available: bool,
    pub nitro_sense_available: bool,
    pub predator_sense_available: bool,
    pub damx_daemon_active: Option<bool>,
}

impl DriverRuntimeStatus {
    pub fn is_ready_for(&self, feature: DriverRuntimeFeature) -> bool {
        match feature {
            DriverRuntimeFeature::PerformanceProfile => {
                self.linuwu_sense_loaded
                    && self.platform_profile_usable
                    && self.platform_profile_available
                    && self.platform_profile_choices_available
            }
            DriverRuntimeFeature::DeviceSettings => {
                self.linuwu_sense_loaded
                    && (self.nitro_sense_available != self.predator_sense_available)
            }
        }
    }
}

pub fn get_driver_runtime_status() -> DriverRuntimeStatus {
    DriverRuntimeStatus {
        linuwu_sense_loaded: Path::new(LINUWU_SENSE_MODULE_PATH).exists(),
        platform_profile_module_loaded: Path::new(PLATFORM_PROFILE_MODULE_PATH).exists(),
        platform_profile_usable: super::performance::provider_ready(),
        platform_profile_available: Path::new(PLATFORM_PROFILE_PATH).exists(),
        platform_profile_choices_available: Path::new(PLATFORM_PROFILE_CHOICES_PATH).exists(),
        nitro_sense_available: Path::new(sense::NITRO_DIR).exists(),
        predator_sense_available: sense::predator_present(),
        damx_daemon_active: systemd_unit_is_active(DAMX_DAEMON_SERVICE),
    }
}

pub fn ensure_driver_runtime_ready(feature: DriverRuntimeFeature) -> PredatorResult<()> {
    let current_status = get_driver_runtime_status();

    if current_status.is_ready_for(feature) {
        return Ok(());
    }

    anyhow::bail!(
        "Driver interface for {feature:?} is unavailable. Automatic initialization is disabled."
    )
}

pub fn writable_attribute(path: &str) -> bool {
    fs::symlink_metadata(path).is_ok_and(|m| m.is_file() && m.permissions().mode() & 0o200 != 0)
}

pub(super) fn reviewed_model(model: &str) -> bool {
    model.split_whitespace().any(|w| w == "PHN16-73")
}

pub fn validate_driver_model() -> PredatorResult<()> {
    let model = fs::read_to_string("/sys/class/dmi/id/product_name")?;
    anyhow::ensure!(
        reviewed_model(&model),
        "Driver initialization is restricted to PHN16-73."
    );
    Ok(())
}

// Loading can restore saved profile and fan state from the upstream source.
// Before the module exists there is no fan attribute to read, so only AC applies.
// An already loaded module is never touched again.
fn load_preconditions(module_loaded: bool, ac: Option<bool>) -> PredatorResult<()> {
    anyhow::ensure!(
        module_loaded || ac == Some(true),
        "Loading the driver requires confirmed AC power."
    );
    Ok(())
}

// Pure check of the state after a load. Nothing here compensates or reloads.
// Any failure keeps the operation uncertain and the hold in place.
fn verify_after_load(
    provider_ready: bool,
    fans: Option<FanPair>,
    ac: Option<bool>,
) -> PredatorResult<()> {
    anyhow::ensure!(
        provider_ready,
        "Driver loaded but the Acer profile provider is unverified. Verify cooling independently."
    );
    anyhow::ensure!(
        fans == Some(FanPair::AUTO),
        "Driver loaded but fans do not read Auto ({fans:?}). Verify cooling and restore Auto independently."
    );
    anyhow::ensure!(
        ac == Some(true),
        "Driver loaded but AC power is not confirmed. Verify cooling independently."
    );
    Ok(())
}

/// Read-only. Usable before the lifecycle marker exists and again inside it.
pub fn ensure_init_preconditions() -> PredatorResult<()> {
    load_preconditions(
        Path::new(LINUWU_SENSE_MODULE_PATH).exists(),
        super::telemetry::ac_connected(),
    )
}

// Explicit CLI operation only. Never unload modules or manipulate services.
pub fn initialize_driver_runtime() -> PredatorResult<DriverRuntimeStatus> {
    validate_driver_model()?;
    if !Path::new(LINUWU_SENSE_MODULE_PATH).exists() {
        ensure_init_preconditions()?;
        run("/usr/sbin/modprobe", &LINUWU_SENSE_MODPROBE_ARGS, 10)?;
        let status = get_driver_runtime_status();
        verify_after_load(
            status.platform_profile_usable,
            super::fan::get_fan_speed().ok(),
            super::telemetry::ac_connected(),
        )?;
        return Ok(status);
    }
    let status = get_driver_runtime_status();
    anyhow::ensure!(
        status.is_ready_for(DriverRuntimeFeature::PerformanceProfile)
            || status.is_ready_for(DriverRuntimeFeature::DeviceSettings),
        "No compatible driver interface appeared."
    );
    Ok(status)
}

pub(super) fn systemd_unit_is_active(unit: &str) -> Option<bool> {
    if !crate::process::installed("/usr/bin/systemctl") {
        return None;
    }
    service_state(
        run(
            "/usr/bin/systemctl",
            &["--system", "show", "--property=LoadState,ActiveState", unit],
            1,
        )
        .as_deref()
        .ok(),
    )
}

fn service_state(value: Option<&str>) -> Option<bool> {
    let mut lines = value?.lines();
    let (first, second) = (lines.next()?, lines.next()?);
    if lines.next().is_some() {
        return None;
    }
    match (first, second) {
        ("LoadState=loaded", "ActiveState=active") | ("ActiveState=active", "LoadState=loaded") => {
            Some(true)
        }
        ("LoadState=loaded", "ActiveState=inactive")
        | ("ActiveState=inactive", "LoadState=loaded") => Some(false),
        _ => None,
    }
}

pub fn activity_label(active: Option<bool>) -> &'static str {
    match active {
        Some(true) => "yes",
        Some(false) => "no",
        None => "unknown",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn service_failures_are_unknown() {
        assert_eq!(
            service_state(Some("LoadState=loaded\nActiveState=active")),
            Some(true)
        );
        assert_eq!(
            service_state(Some("ActiveState=inactive\nLoadState=loaded")),
            Some(false)
        );
        for value in [
            None,
            Some("failed"),
            Some("activating"),
            Some(""),
            Some("LoadState=not-found\nActiveState=inactive"),
        ] {
            assert_eq!(service_state(value), None);
        }
        assert_eq!(
            LINUWU_SENSE_MODPROBE_ARGS,
            ["linuwu_sense", "predator_v4=1"]
        );
    }
    #[test]
    fn load_needs_ac_but_not_a_fan_attribute_and_loaded_driver_is_untouched() {
        assert!(load_preconditions(false, Some(true)).is_ok());
        for ac in [None, Some(false)] {
            assert!(load_preconditions(false, ac).is_err());
            // Already loaded: no physical operation, so nothing to precheck.
            assert!(load_preconditions(true, ac).is_ok());
        }
    }

    #[test]
    fn post_load_state_must_be_provider_auto_and_ac() {
        let auto = FanPair::parse_reading("0,0");
        assert!(verify_after_load(true, auto, Some(true)).is_ok());
        assert!(verify_after_load(false, auto, Some(true)).is_err());
        assert!(verify_after_load(true, auto, Some(false)).is_err());
        assert!(verify_after_load(true, auto, None).is_err());
        for reading in [
            "100,100", "60,70", "0,100", "unknown", "", "0,0,0", "-1,0", "999,0",
        ] {
            let fans = FanPair::parse_reading(reading);
            let error = verify_after_load(true, fans, Some(true)).unwrap_err();
            assert!(error.to_string().contains("restore Auto independently"));
        }
        // An unreadable attribute is unknown, never Auto.
        assert!(verify_after_load(true, None, Some(true)).is_err());
    }

    #[test]
    fn exact_product_token() {
        assert!(reviewed_model("Predator\tPHN16-73\n"));
        for model in ["", "OTHER", "PHN16-73-OTHER", "OTHER-PHN16-73"] {
            assert!(!reviewed_model(model));
        }
    }
}
