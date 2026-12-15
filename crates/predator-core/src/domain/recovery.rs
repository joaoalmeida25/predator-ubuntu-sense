//! Recovery planning for an unresolved hardware operation.
//!
//! The plan is advice built from read-only state. It never clears the hold,
//! never writes, and offers no privileged shortcut. The hold blocks every
//! write from this application, including a return to fan automatic, so a
//! manual or maximum fan setting can remain while the hold is reviewed. The
//! administrator's out-of-band restoration procedure, prepared before any
//! manual fan session, is the only route back in that state.

use super::fan::FanPair;
use serde::{Deserialize, Serialize};

pub const UNKNOWN: &str =
    "Hardware hold status unknown. Writes require a trusted administrator preflight.";

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HoldStatus {
    Clear,
    Held,
    #[default]
    #[serde(other)]
    Unknown,
}

impl HoldStatus {
    pub fn blocked(self) -> bool {
        self != Self::Clear
    }

    pub fn reconcile(self, blocked: bool) -> Self {
        match self {
            Self::Clear if blocked => Self::Unknown,
            status => status,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryPlan {
    pub hold: bool,
    #[serde(default)]
    pub hold_status: HoldStatus,
    /// `auto`, `max`, `manual` or null when unreadable.
    pub fan_mode: Option<String>,
    pub fan_speed: Option<FanPair>,
    pub calibration_running: Option<bool>,
    /// Ordered actions for the user and administrator.
    pub steps: Vec<String>,
    /// Conditions that persist while the plan is followed.
    pub warnings: Vec<String>,
}

pub fn plan(
    hold_status: HoldStatus,
    fan: Option<FanPair>,
    calibration: Option<bool>,
) -> RecoveryPlan {
    let hold = hold_status.blocked();
    let mut steps = Vec::new();
    let mut warnings = Vec::new();
    let fan_mode = fan.map(|pair| pair.mode().to_owned());
    if hold_status == HoldStatus::Unknown {
        steps.push(UNKNOWN.into());
    }
    if hold {
        steps.extend(
            [
                "Stop hardware requests from every client. Do not retry the failed request or replay a preset.",
                "Record the error, feature, requested value, preset step results and the time.",
                "Ask an administrator to follow the operator review in docs/backend-control.md. This application has no reset command and cannot clear the hold.",
                "After documented reconciliation, reopen the application, refresh and make any further change as a new explicit decision.",
            ]
            .map(str::to_owned),
        );
        match fan {
            Some(FanPair::AUTO) => {}
            Some(pair) => warnings.push(format!(
                "The driver reports fan setting CPU {}%, GPU {}%. The hold also blocks the return to automatic from this application. The administrator should use the restoration procedure prepared before the session, then reconcile the hold.",
                pair.cpu, pair.gpu
            )),
            None => warnings.push(
                "The fan setting cannot be read. Treat it as possibly manual until an administrator confirms otherwise.".into(),
            ),
        }
    } else if let Some(pair) = fan.filter(|pair| *pair != FanPair::AUTO) {
        warnings.push(format!(
            "A {} fan setting (CPU {}%, GPU {}%) remains with nothing supervising it. Choose automatic to return control to the firmware.",
            pair.mode(),
            pair.cpu,
            pair.gpu
        ));
    }
    if calibration == Some(true) {
        warnings.push(
            "Battery calibration reports running. Keep AC connected until it finishes or stop it with a separate explicit request.".into(),
        );
        if hold {
            warnings.push(
                "Stopping calibration from this application also waits for the hold to be reconciled.".into(),
            );
        }
    }
    RecoveryPlan {
        hold,
        hold_status,
        fan_mode,
        fan_speed: fan,
        calibration_running: calibration,
        steps,
        warnings,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hold_with_manual_fans_names_the_blocked_return() {
        let p = plan(
            HoldStatus::Held,
            Some(FanPair { cpu: 60, gpu: 70 }),
            Some(false),
        );
        assert!(p.hold && p.steps.len() == 4);
        assert_eq!(p.fan_mode.as_deref(), Some("manual"));
        assert_eq!(p.warnings.len(), 1);
        assert!(p.warnings[0].contains("blocks the return to automatic"));
        let unknown = plan(HoldStatus::Held, None, None);
        assert!(unknown.warnings[0].contains("cannot be read"));
        assert!(plan(HoldStatus::Held, Some(FanPair::AUTO), None)
            .warnings
            .is_empty());
    }

    #[test]
    fn unknown_requires_preflight() {
        let result = plan(HoldStatus::Unknown, None, Some(true));
        assert!(result.hold && result.steps[0] == UNKNOWN);
        assert_eq!(HoldStatus::Clear.reconcile(true), HoldStatus::Unknown);
    }

    #[test]
    fn no_hold_means_no_steps() {
        let p = plan(HoldStatus::Clear, Some(FanPair::AUTO), Some(false));
        assert!(p.steps.is_empty() && p.warnings.is_empty());
        let max = plan(HoldStatus::Clear, Some(FanPair::MAX), Some(true));
        assert!(max.steps.is_empty());
        assert_eq!(max.warnings.len(), 2);
        assert_eq!(plan(HoldStatus::Held, None, Some(true)).warnings.len(), 3);
    }
}
