//! Fan pair through `predator_sense/fan_speed`. No EC, WMI or PWM access.
//! Firmware thermal protection is left in place.

use super::sense::{self, Attribute};
use crate::{
    domain::{
        fan::{FanPair, FanRequest},
        gate::{Gates, GATED},
    },
    errors::PredatorResult,
};

pub fn get_fan_speed() -> PredatorResult<FanPair> {
    FanPair::parse_reading(&sense::read(Attribute::FanSpeed)?)
        .ok_or_else(|| anyhow::anyhow!("Unrecognized fan_speed reading."))
}

pub fn ensure_fan_writable(request: FanRequest) -> PredatorResult<()> {
    // `Manual` can be constructed directly, so bounds are checked again here.
    if let FanRequest::Manual(pair) = request {
        FanRequest::manual(pair.cpu, pair.gpu).map_err(anyhow::Error::msg)?;
    }
    sense::ensure_writable(Attribute::FanSpeed)?;
    if matches!(request, FanRequest::Manual(_)) {
        anyhow::ensure!(Gates::compiled().fan_manual, GATED);
    }
    get_fan_speed()?;
    Ok(())
}

pub fn set_fan(request: FanRequest) -> PredatorResult<()> {
    ensure_fan_writable(request)?;
    let pair = request.pair();
    sense::write(Attribute::FanSpeed, &format!("{},{}", pair.cpu, pair.gpu))?;
    let current = get_fan_speed()?;
    anyhow::ensure!(
        current == pair,
        "failed to apply fan setting. Expected '{},{}', current '{},{}'",
        pair.cpu,
        pair.gpu,
        current.cpu,
        current.gpu
    );
    Ok(())
}
