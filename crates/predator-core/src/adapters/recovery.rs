//! Read-only inputs for `domain::recovery`. Usable without privileges.
use super::{battery, fan};
use crate::{
    domain::recovery::{plan, HoldStatus, RecoveryPlan},
    lifecycle::hold_status,
};

pub fn collect(initial: HoldStatus) -> RecoveryPlan {
    let fans = fan::get_fan_speed().ok();
    let calibration = battery::get_battery_calibration().ok();
    let status = if initial == hold_status() {
        initial
    } else {
        HoldStatus::Unknown
    };
    plan(status, fans, calibration)
}
