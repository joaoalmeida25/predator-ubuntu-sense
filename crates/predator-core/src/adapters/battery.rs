use super::{
    device_settings::{read_bool, set_bool},
    sense::{self, Attribute},
    telemetry,
};
use crate::{
    domain::battery::{preflight, CalibrationRequest, CalibrationState},
    errors::PredatorResult,
};

pub fn get_battery_limiter() -> PredatorResult<bool> {
    read_bool(Attribute::BatteryLimiter)
}

pub fn set_battery_limiter(enabled: bool) -> PredatorResult<()> {
    ensure_limiter_idle()?;
    set_bool(Attribute::BatteryLimiter, enabled, "battery limiter")
}

pub fn ensure_limiter_idle() -> PredatorResult<()> {
    let device = sense::resolve()?;
    anyhow::ensure!(
        limiter_ready(device, get_battery_calibration().ok()),
        "Limiter changes require confirmed idle calibration on Predator."
    );
    Ok(())
}

/// Read-only. Requires the verified `predator_sense` directory.
pub fn get_battery_calibration() -> PredatorResult<bool> {
    read_bool(Attribute::BatteryCalibration)
}

/// Fresh readings for the calibration policy. Read-only.
pub fn calibration_state() -> CalibrationState {
    CalibrationState {
        running: get_battery_calibration().ok(),
        ac_connected: telemetry::ac_connected(),
        battery_limiter: get_battery_limiter().ok(),
    }
}

/// Read-only preflight for the CLI and the helper, before any marker exists.
pub fn ensure_calibration_ready(request: CalibrationRequest) -> PredatorResult<()> {
    sense::ensure_writable(Attribute::BatteryCalibration)?;
    preflight(request, calibration_state()).map_err(anyhow::Error::msg)
}

/// Helper only, inside the lifecycle guard. One write, one readback, no retry.
/// A refused start can read back as idle, which is reported as a mismatch and
/// leaves the hold, the same as every other unverified setting.
pub fn set_battery_calibration(request: CalibrationRequest) -> PredatorResult<()> {
    ensure_calibration_ready(request)?;
    let expected = request.running();
    sense::write(
        Attribute::BatteryCalibration,
        if expected { "1" } else { "0" },
    )?;
    let current = get_battery_calibration()?;
    anyhow::ensure!(
        current == expected,
        "failed to apply battery calibration. Expected '{expected}', current '{current}'"
    );
    Ok(())
}

fn limiter_ready(device: sense::Sense, calibration: Option<bool>) -> bool {
    device == sense::Sense::Nitro || calibration == Some(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_verified_nitro_is_exempt() {
        for state in [Some(true), None, Some(false)] {
            assert_eq!(
                limiter_ready(sense::Sense::Predator, state),
                state == Some(false)
            );
            assert!(limiter_ready(sense::Sense::Nitro, state));
        }
    }
}
