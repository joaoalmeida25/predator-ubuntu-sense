//! Build-time gates for candidate hardware access.
//!
//! Every gate is off in a normal build. A separately authorized validation
//! build enables them with the Cargo features of the same name. There is no
//! runtime switch or configuration file.
//!
//! ENE reports have a second, independent interlock. `adapters::ene_rgb` reads
//! `PREDATOR_ENE_RGB_VALIDATION` with `option_env!` when predator-core is
//! compiled. The same variable is read here so that preflight, capabilities
//! and the adapter always agree. Without it a `candidate-lighting` build would
//! offer a control whose send is refused only after the lifecycle marker
//! exists, which would leave a hold. `build.rs` makes Cargo rebuild when the
//! variable changes.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Gates {
    /// Firmware fan auto and maximum.
    pub fan: bool,
    /// Bounded manual fan pair. Implies `fan`.
    pub fan_manual: bool,
    /// Fan curve shadow evaluation. Never opens a runtime write path.
    pub fan_curve: bool,
    /// ENE keyboard reports.
    pub lighting: bool,
    /// ENE cover logo writes and target probes. Implies `lighting`.
    pub lighting_targets: bool,
    /// `PREDATOR_ENE_RGB_VALIDATION=1` at predator-core compilation.
    pub ene_validation: bool,
    /// Writes below the `predator_sense` directory other than fans and calibration.
    pub settings: bool,
    /// `predator_sense/battery_calibration` start and stop.
    pub battery_calibration: bool,
    /// Read-only consumer of the exact mode key report.
    pub hotkeys: bool,
    /// Login autostart entry and logind sleep notifications.
    pub session: bool,
    /// Reapply of a reviewed configuration on login or resume. Implies `session`.
    pub reapply: bool,
}

pub const GATED: &str = "Candidate control. Disabled in this build pending hardware validation.";
pub const ENE_INTERLOCK: &str =
    "Candidate lighting needs PREDATOR_ENE_RGB_VALIDATION=1 when predator-core is compiled. Disabled in this build.";

const fn is_one(value: Option<&str>) -> bool {
    match value {
        Some(text) => {
            let bytes = text.as_bytes();
            bytes.len() == 1 && bytes[0] == b'1'
        }
        None => false,
    }
}

impl Gates {
    pub const NONE: Self = Self {
        fan: false,
        fan_manual: false,
        fan_curve: false,
        lighting: false,
        lighting_targets: false,
        ene_validation: false,
        settings: false,
        battery_calibration: false,
        hotkeys: false,
        session: false,
        reapply: false,
    };

    pub const ALL: Self = Self {
        fan: true,
        fan_manual: true,
        fan_curve: true,
        lighting: true,
        lighting_targets: true,
        ene_validation: true,
        settings: true,
        battery_calibration: true,
        hotkeys: true,
        session: true,
        reapply: true,
    };

    pub const fn compiled() -> Self {
        Self {
            fan: cfg!(feature = "candidate-fan"),
            fan_manual: cfg!(feature = "candidate-fan-manual"),
            fan_curve: cfg!(feature = "candidate-fan-curve"),
            lighting: cfg!(feature = "candidate-lighting"),
            lighting_targets: cfg!(feature = "candidate-lighting-targets"),
            ene_validation: is_one(option_env!("PREDATOR_ENE_RGB_VALIDATION")),
            settings: cfg!(feature = "candidate-settings"),
            battery_calibration: cfg!(feature = "candidate-battery-calibration"),
            hotkeys: cfg!(feature = "candidate-hotkeys"),
            session: cfg!(feature = "candidate-session"),
            reapply: cfg!(feature = "candidate-reapply"),
        }
    }

    /// Fixed order for lifecycle-v2 peers. A peer can only assert equality,
    /// never enable a gate. Include the independent compile-time interlock.
    pub fn signature(self) -> String {
        [
            self.fan,
            self.fan_manual,
            self.fan_curve,
            self.lighting,
            self.lighting_targets,
            self.ene_validation,
            self.settings,
            self.battery_calibration,
            self.hotkeys,
            self.session,
            self.reapply,
        ]
        .into_iter()
        .map(|on| if on { '1' } else { '0' })
        .collect()
    }

    pub fn check_peer(self, peer: Option<&str>) -> anyhow::Result<()> {
        anyhow::ensure!(
            peer == Some(self.signature().as_str()),
            "Incompatible build gates. Install matching desktop, CLI and helper builds."
        );
        Ok(())
    }

    /// Keyboard reports need the Cargo gate and the compile-time interlock.
    pub const fn keyboard_sendable(self) -> bool {
        self.lighting && self.ene_validation
    }

    /// Cover logo writes and target probes need every lighting interlock.
    pub const fn targets_sendable(self) -> bool {
        self.lighting && self.lighting_targets && self.ene_validation
    }

    /// The reason a lighting request is refused, if any. Checked before the
    /// lifecycle marker exists.
    pub const fn lighting_refusal(self, targets: bool) -> Option<&'static str> {
        if !self.lighting || (targets && !self.lighting_targets) {
            Some(GATED)
        } else if !self.ene_validation {
            Some(ENE_INTERLOCK)
        } else {
            None
        }
    }

    pub const fn reapply_available(self) -> bool {
        self.session && self.reapply
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_peer_gate_must_match() {
        let gates = Gates::compiled();
        let signature = gates.signature();
        assert_eq!(signature.len(), 11);
        assert!(gates.check_peer(Some(&signature)).is_ok());
        assert!(gates.check_peer(None).is_err());
        for index in 0..signature.len() {
            let mut changed = signature.clone().into_bytes();
            changed[index] ^= 1;
            assert!(gates
                .check_peer(Some(std::str::from_utf8(&changed).unwrap()))
                .is_err());
        }
        assert!(!gates.fan_manual || gates.fan);
        assert!(!gates.lighting_targets || gates.lighting);
        assert!(!gates.reapply || gates.session);
    }

    #[test]
    fn interlock_requires_exactly_one() {
        assert!(is_one(Some("1")));
        for value in [
            None,
            Some(""),
            Some("0"),
            Some("true"),
            Some("1 "),
            Some("11"),
        ] {
            assert!(!is_one(value), "{value:?}");
        }
    }

    #[test]
    fn lighting_needs_both_interlocks() {
        let mut gates = Gates::ALL;
        assert!(gates.keyboard_sendable() && gates.targets_sendable());
        assert_eq!(gates.lighting_refusal(true), None);
        gates.ene_validation = false;
        assert!(!gates.keyboard_sendable() && !gates.targets_sendable());
        assert_eq!(gates.lighting_refusal(false), Some(ENE_INTERLOCK));
        let mut gates = Gates::ALL;
        gates.lighting_targets = false;
        assert!(gates.keyboard_sendable() && !gates.targets_sendable());
        assert_eq!(gates.lighting_refusal(true), Some(GATED));
        assert_eq!(Gates::NONE.lighting_refusal(false), Some(GATED));
        assert!(!Gates::NONE.reapply_available());
    }

    #[test]
    fn default_build_opens_nothing() {
        // Fixture for the default feature set. Candidate builds skip it.
        if cfg!(any(
            feature = "candidate-fan",
            feature = "candidate-fan-curve",
            feature = "candidate-lighting",
            feature = "candidate-settings",
            feature = "candidate-battery-calibration",
            feature = "candidate-hotkeys",
            feature = "candidate-session",
        )) {
            return;
        }
        let gates = Gates::compiled();
        assert_eq!(
            Gates {
                ene_validation: false,
                ..gates
            },
            Gates::NONE
        );
    }
}
