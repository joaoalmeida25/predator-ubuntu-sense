//! Battery calibration policy.
//!
//! Linuwu-Sense documents `battery_calibration`: `1` starts a full calibration
//! cycle and `0` stops it, with AC connected throughout
//! (<https://github.com/0x7375646F/Linuwu-Sense>). A PHN16-73 report shows the
//! attribute with `predator_v4=1`
//! (<https://github.com/0x7375646F/Linuwu-Sense/issues/126>). Neither proves
//! the readback semantics on this machine.
//!
//! Calibration is a high-impact, explicit, single action. It is never part of
//! a preset, a reapply configuration, a hotkey or any automation, and nothing
//! polls it with writes. The application does not supervise the cycle.

pub const CALIBRATION_CONFIRMATION: &str = "start-battery-calibration";
pub const CALIBRATION_STARTED: &str = "Battery calibration start accepted and read back as running. Keep AC connected until it finishes. The application does not supervise the cycle.";
pub const CALIBRATION_STOPPED: &str = "Battery calibration stop read back as not running.";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CalibrationRequest {
    Start,
    Stop,
}

impl CalibrationRequest {
    /// The value written and expected on readback.
    pub const fn running(self) -> bool {
        matches!(self, Self::Start)
    }
}

/// Fresh readings taken immediately before the request, in the same process.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CalibrationState {
    pub running: Option<bool>,
    pub ac_connected: Option<bool>,
    pub battery_limiter: Option<bool>,
}

/// Decides whether an explicit request may reach the lifecycle guard.
///
/// Start needs a readable idle state, AC confirmed online and the battery
/// limiter confirmed off. The limiter and calibration interact in an
/// undocumented way, so the project refuses the combination. Stop needs only a
/// readable state, so the safe direction is never blocked by AC or limiter.
pub fn preflight(request: CalibrationRequest, state: CalibrationState) -> Result<(), String> {
    let running = state
        .running
        .ok_or("Cannot read the current battery calibration state.")?;
    match request {
        CalibrationRequest::Start => {
            if running {
                return Err("Battery calibration already reads as running.".into());
            }
            if state.ac_connected != Some(true) {
                return Err(
                    "Battery calibration needs AC power confirmed online for the whole cycle."
                        .into(),
                );
            }
            match state.battery_limiter {
                Some(false) => Ok(()),
                Some(true) => Err(
                    "Turn the battery limiter off first. Its interaction with calibration is undocumented."
                        .into(),
                ),
                None => Err("Cannot confirm the battery limiter is off.".into()),
            }
        }
        CalibrationRequest::Stop => Ok(()),
    }
}

/// The desktop sends this exact token only after the user ticks the
/// confirmation. This acknowledgment does not replace privileged authorization.
pub fn confirm(token: &str) -> Result<(), String> {
    if token == CALIBRATION_CONFIRMATION {
        Ok(())
    } else {
        Err("Battery calibration start needs explicit confirmation.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const IDLE: CalibrationState = CalibrationState {
        running: Some(false),
        ac_connected: Some(true),
        battery_limiter: Some(false),
    };

    #[test]
    fn start_needs_every_precondition() {
        assert!(preflight(CalibrationRequest::Start, IDLE).is_ok());
        for state in [
            CalibrationState {
                running: None,
                ..IDLE
            },
            CalibrationState {
                running: Some(true),
                ..IDLE
            },
            CalibrationState {
                ac_connected: None,
                ..IDLE
            },
            CalibrationState {
                ac_connected: Some(false),
                ..IDLE
            },
            CalibrationState {
                battery_limiter: None,
                ..IDLE
            },
            CalibrationState {
                battery_limiter: Some(true),
                ..IDLE
            },
        ] {
            assert!(
                preflight(CalibrationRequest::Start, state).is_err(),
                "{state:?}"
            );
        }
    }

    #[test]
    fn stop_is_never_blocked_by_power_state() {
        for running in [Some(true), Some(false)] {
            let state = CalibrationState {
                running,
                ac_connected: Some(false),
                battery_limiter: None,
            };
            assert!(preflight(CalibrationRequest::Stop, state).is_ok());
        }
        let unreadable = CalibrationState {
            running: None,
            ..IDLE
        };
        assert!(preflight(CalibrationRequest::Stop, unreadable).is_err());
    }

    #[test]
    fn confirmation_is_exact() {
        assert!(confirm(CALIBRATION_CONFIRMATION).is_ok());
        for token in [
            "",
            "yes",
            "start",
            "start-battery-calibration ",
            "START-BATTERY-CALIBRATION",
        ] {
            assert!(confirm(token).is_err(), "{token:?}");
        }
    }
}
