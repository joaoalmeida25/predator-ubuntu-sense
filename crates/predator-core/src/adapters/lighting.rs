//! Gated wiring to `ene_rgb`, which owns discovery, target capability checks
//! and the report layout. `apply` and `probe` are for the privileged helper
//! inside the lifecycle guard. Everything else is a read-only preflight.
//!
//! Contract with `ene_rgb` for separate targets: `discover_target` accepts only
//! `lid` or `button` and exchanges the A1/A2/A3 capability reports without A4.
//! Only `send_target_static` is eligible. Accessory animation is blocked.

use super::ene_rgb;
use crate::{
    domain::{
        gate::Gates,
        lighting::{validate_lid, LightingRequest, LightingTarget, KEYBOARD_ZONES},
    },
    errors::PredatorResult,
};

/// Metadata only. No device is opened.
pub fn discover() -> PredatorResult<()> {
    ene_rgb::discover()
}

/// Pure argument check. Keyboard reports are built and discarded. The logo has
/// no pure report builder, so the project bounds are checked instead.
pub fn validate(request: &LightingRequest) -> PredatorResult<()> {
    let brightness = request.brightness();
    anyhow::ensure!(brightness <= 100, "Brightness must be between 0 and 100.");
    match request {
        LightingRequest::Keyboard { color, .. } => {
            for zone in KEYBOARD_ZONES {
                ene_rgb::static_report(zone, *color, brightness)?;
            }
        }
        LightingRequest::Zone { zone, color, .. } => {
            ene_rgb::static_report(*zone, *color, brightness)?;
        }
        LightingRequest::Effect {
            effect,
            color,
            speed,
            direction,
            ..
        } => {
            ene_rgb::effect_report(effect, *color, brightness, *speed, *direction)?;
        }
        LightingRequest::LidStatic { .. } => {
            validate_lid(request).map_err(anyhow::Error::msg)?;
        }
    }
    Ok(())
}

fn ensure_gates(targets: bool) -> PredatorResult<()> {
    match Gates::compiled().lighting_refusal(targets) {
        Some(reason) => anyhow::bail!(reason),
        None => ene_rgb::ensure_dispatch_ready(),
    }
}

/// Every check that can fail before an effect. The helper calls this before
/// the lifecycle marker exists, so a refused build or argument never holds.
pub fn ensure_ready(request: &LightingRequest) -> PredatorResult<()> {
    validate(request)?;
    discover()?;
    ensure_gates(request.targets_lid())
}

/// Success means the transport accepted every report. There is no readback.
pub fn apply(request: &LightingRequest) -> PredatorResult<()> {
    ensure_ready(request)?;
    match request {
        LightingRequest::Keyboard { color, brightness } => {
            // Individual masks only. The all-zone mask is unverified here.
            for zone in KEYBOARD_ZONES {
                ene_rgb::send_static(zone, *color, *brightness)?;
            }
            Ok(())
        }
        LightingRequest::Zone {
            zone,
            color,
            brightness,
        } => ene_rgb::send_static(*zone, *color, *brightness),
        LightingRequest::Effect {
            effect,
            color,
            brightness,
            speed,
            direction,
        } => ene_rgb::send_effect(effect, *color, *brightness, *speed, *direction),
        LightingRequest::LidStatic { color, brightness } => {
            ene_rgb::send_target_static(LightingTarget::Lid.as_str(), *color, *brightness)
        }
    }
}

/// Read-only preflight for an explicit probe.
pub fn ensure_probe_ready(_target: LightingTarget) -> PredatorResult<()> {
    discover()?;
    ensure_gates(true)
}

/// Explicit privileged probe. The target selection report changes controller
/// state, so the helper runs this inside the lifecycle guard like a write.
/// Never called on startup, polling, resume or snapshot.
pub fn probe(target: LightingTarget) -> PredatorResult<()> {
    ensure_probe_ready(target)?;
    ene_rgb::discover_target(target.as_str())
}
