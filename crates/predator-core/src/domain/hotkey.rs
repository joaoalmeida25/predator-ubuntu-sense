//! Physical mode key, from one community capture on PHN16-73: the Acer EC HID
//! device `1025:174B` emits the exact report `04 85 ff` for the mode key, and
//! firmware can refuse some modes below 40% battery.
//! <https://github.com/cleyton1986/predator-sense#physical-mode-switch-key>
//!
//! Only that report from that device is recognized. Every other report is
//! discarded unread by this module. There is no keyboard logging, grab or
//! generic event stream. The PredatorSense key arrives as a separate WMI input
//! event whose key mapping is not verified, so it is not consumed.

use super::performance::PerformanceProfile;
use serde::{Deserialize, Serialize};
use std::time::Duration;

/// `HID_ID` vendor and product fields as the kernel prints them.
pub const VENDOR: &str = "00001025";
pub const PRODUCT: &str = "0000174B";
pub const MODE_KEY_REPORT: [u8; 3] = [0x04, 0x85, 0xff];
/// Presses closer together than this are one press.
pub const DEBOUNCE: Duration = Duration::from_millis(750);
/// Time allowed for firmware to switch the profile itself before it is read.
pub const SETTLE: Duration = Duration::from_millis(1500);
pub const LOW_BATTERY_PERCENT: u8 = 40;
pub const PREDATOR_SENSE_KEY_GAP: &str = "The PredatorSense key arrives as a WMI input event with no verified key mapping, so it is not consumed. A desktop keyboard shortcut can launch the application.";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HotkeyEvent {
    ModeKey,
}

/// Exact match only. Length, report ID and payload must all agree.
pub fn classify(report: &[u8]) -> Option<HotkeyEvent> {
    (report == MODE_KEY_REPORT).then_some(HotkeyEvent::ModeKey)
}

/// `HID_ID=BBBB:VVVVVVVV:PPPPPPPP`. Returns the bus for the exact device.
pub fn match_hid_id(value: &str) -> Option<&str> {
    let mut parts = value.split(':');
    let (bus, vendor, product) = (parts.next()?, parts.next()?, parts.next()?);
    (parts.next().is_none()
        && bus.len() == 4
        && bus.bytes().all(|b| b.is_ascii_hexdigit())
        && vendor == VENDOR
        && product == PRODUCT)
        .then_some(bus)
}

/// Monotonic debounce. Time going backwards is treated as a new press.
#[derive(Debug, Default)]
pub struct Debouncer {
    last: Option<Duration>,
}

impl Debouncer {
    pub fn accept(&mut self, now: Duration) -> bool {
        let accepted = self
            .last
            .is_none_or(|last| now < last || now - last >= DEBOUNCE);
        if accepted {
            self.last = Some(now);
        }
        accepted
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ModeKeyPreference {
    /// The device is not opened.
    #[default]
    Off,
    /// Report what the firmware did. Never writes.
    Notify,
    /// If firmware kept the profile, offer the next supported profile through
    /// the ordinary authenticated profile change.
    Cycle,
}

/// Fresh state read after `SETTLE`, plus the profile shown before the press.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModeKeyContext {
    pub before: Option<PerformanceProfile>,
    pub fresh: Option<PerformanceProfile>,
    pub choices: Vec<PerformanceProfile>,
    pub profile_writable: bool,
    pub ac_connected: Option<bool>,
    pub battery_percent: Option<u8>,
    pub hold: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ModeKeyDecision {
    Ignore,
    /// Firmware already changed the profile. Never cycle on top of it.
    FirmwareSwitched(PerformanceProfile),
    Notify(&'static str),
    /// Request this profile through the normal lifecycle path.
    Cycle(PerformanceProfile),
}

const ORDER: [PerformanceProfile; 5] = [
    PerformanceProfile::LowPower,
    PerformanceProfile::Quiet,
    PerformanceProfile::Balanced,
    PerformanceProfile::BalancedPerformance,
    PerformanceProfile::Performance,
];

fn next(current: PerformanceProfile, choices: &[PerformanceProfile]) -> Option<PerformanceProfile> {
    let start = ORDER.iter().position(|p| *p == current)?;
    (1..ORDER.len())
        .map(|step| ORDER[(start + step) % ORDER.len()])
        .find(|p| choices.contains(p))
}

pub fn decide_mode_key(preference: ModeKeyPreference, ctx: &ModeKeyContext) -> ModeKeyDecision {
    if preference == ModeKeyPreference::Off {
        return ModeKeyDecision::Ignore;
    }
    let Some(fresh) = ctx.fresh.filter(|p| ctx.choices.contains(p)) else {
        return ModeKeyDecision::Notify(
            "Mode key pressed, but no fresh supported profile could be read. Nothing was changed.",
        );
    };
    let Some(before) = ctx.before else {
        return ModeKeyDecision::Notify(
            "Mode key pressed. The earlier profile was unknown, so nothing was changed.",
        );
    };
    if before != fresh {
        return ModeKeyDecision::FirmwareSwitched(fresh);
    }
    if preference == ModeKeyPreference::Notify {
        return ModeKeyDecision::Notify("Mode key pressed. The firmware kept the current profile.");
    }
    if ctx.hold {
        return ModeKeyDecision::Notify(
            "Mode key pressed. Hardware writes are held for administrator review.",
        );
    }
    if !ctx.profile_writable {
        return ModeKeyDecision::Notify(
            "Mode key pressed. Profile changes are unavailable right now.",
        );
    }
    let on_ac = ctx.ac_connected == Some(true);
    if !on_ac && ctx.battery_percent.is_none_or(|b| b < LOW_BATTERY_PERCENT) {
        return ModeKeyDecision::Notify(
            "Mode key pressed. On battery below 40% or unknown charge the firmware may refuse a change, so none was requested.",
        );
    }
    match next(fresh, &ctx.choices) {
        Some(target) if target != fresh => ModeKeyDecision::Cycle(target),
        _ => ModeKeyDecision::Notify("Mode key pressed. No other supported profile exists."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use PerformanceProfile::*;

    fn ctx() -> ModeKeyContext {
        ModeKeyContext {
            before: Some(Balanced),
            fresh: Some(Balanced),
            choices: vec![Quiet, Balanced, Performance],
            profile_writable: true,
            ac_connected: Some(true),
            battery_percent: Some(80),
            hold: false,
        }
    }

    #[test]
    fn only_the_exact_report_matches() {
        assert_eq!(classify(&[0x04, 0x85, 0xff]), Some(HotkeyEvent::ModeKey));
        for report in [
            &[][..],
            &[0x04, 0x85][..],
            &[0x04, 0x85, 0xff, 0x00][..],
            &[0x04, 0x85, 0xfe][..],
            &[0x05, 0x85, 0xff][..],
            &[0x85, 0xff][..],
        ] {
            assert_eq!(classify(report), None, "{report:?}");
        }
    }

    #[test]
    fn exact_device_identity() {
        assert_eq!(match_hid_id("0018:00001025:0000174B"), Some("0018"));
        assert_eq!(match_hid_id("0003:00001025:0000174B"), Some("0003"));
        for value in [
            "0018:00001025:0000174b",
            "0018:00001025:0000174C",
            "0018:00000CF2:00005130",
            "0018:00001025:0000174B:0",
            "18:00001025:0000174B",
            "",
        ] {
            assert_eq!(match_hid_id(value), None, "{value}");
        }
    }

    #[test]
    fn debounce_is_monotonic_and_bounded() {
        let mut d = Debouncer::default();
        assert!(d.accept(Duration::from_secs(10)));
        assert!(!d.accept(Duration::from_millis(10_500)));
        assert!(d.accept(Duration::from_millis(10_750)));
        assert!(d.accept(Duration::from_secs(1)));
    }

    #[test]
    fn firmware_switch_is_never_cycled_again() {
        let c = ModeKeyContext {
            fresh: Some(Performance),
            ..ctx()
        };
        assert_eq!(
            decide_mode_key(ModeKeyPreference::Cycle, &c),
            ModeKeyDecision::FirmwareSwitched(Performance)
        );
    }

    #[test]
    fn cycle_needs_fresh_supported_state_and_safe_power() {
        assert_eq!(
            decide_mode_key(ModeKeyPreference::Cycle, &ctx()),
            ModeKeyDecision::Cycle(Performance)
        );
        let wrap = ModeKeyContext {
            before: Some(Performance),
            fresh: Some(Performance),
            ..ctx()
        };
        assert_eq!(
            decide_mode_key(ModeKeyPreference::Cycle, &wrap),
            ModeKeyDecision::Cycle(Quiet)
        );
        assert_eq!(
            decide_mode_key(ModeKeyPreference::Off, &ctx()),
            ModeKeyDecision::Ignore
        );
        assert!(matches!(
            decide_mode_key(ModeKeyPreference::Notify, &ctx()),
            ModeKeyDecision::Notify(_)
        ));
        for c in [
            ModeKeyContext {
                fresh: None,
                ..ctx()
            },
            ModeKeyContext {
                fresh: Some(LowPower),
                before: Some(LowPower),
                ..ctx()
            },
            ModeKeyContext {
                before: None,
                ..ctx()
            },
            ModeKeyContext {
                hold: true,
                ..ctx()
            },
            ModeKeyContext {
                profile_writable: false,
                ..ctx()
            },
            ModeKeyContext {
                ac_connected: Some(false),
                battery_percent: Some(39),
                ..ctx()
            },
            ModeKeyContext {
                ac_connected: None,
                battery_percent: None,
                ..ctx()
            },
            ModeKeyContext {
                choices: vec![Balanced],
                ..ctx()
            },
        ] {
            assert!(
                matches!(
                    decide_mode_key(ModeKeyPreference::Cycle, &c),
                    ModeKeyDecision::Notify(_)
                ),
                "{c:?}"
            );
        }
        let charged = ModeKeyContext {
            ac_connected: Some(false),
            battery_percent: Some(40),
            ..ctx()
        };
        assert_eq!(
            decide_mode_key(ModeKeyPreference::Cycle, &charged),
            ModeKeyDecision::Cycle(Performance)
        );
    }
}
