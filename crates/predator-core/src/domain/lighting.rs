//! Typed lighting requests. Report layout, target capability parsing and
//! per-target bounds live only in `adapters::ene_rgb`.
//!
//! Separate ENE targets follow the coordinator-supplied capture for AN16S-61
//! in <https://github.com/cleyton1986/predator-sense/issues/31> and the README
//! at <https://github.com/cleyton1986/predator-sense>. The cover logo is target
//! `0x83`. The lighting button is target `0x65`, a single LED where an
//! animation hung the bus. Neither is verified on PHN16-73.

use super::rgb::RgbColor;

pub const KEYBOARD_ZONES: [u8; 4] = [1, 2, 3, 4];
pub const KEYBOARD_EFFECTS: [&str; 6] =
    ["breathing", "neon", "wave", "zoom", "meteor", "twinkling"];
pub const ACCEPTED: &str =
    "Lighting report accepted by the device transport. The visual result is not verified.";
pub const PROBED: &str = "Target probe completed. The controller listed the target and returned a matching capability response. No lighting report was sent and nothing visual is verified.";
pub const BUTTON_BLOCKED: &str = "Lighting button writes are blocked. There is no verified static report for PHN16-73, and an animation hung the bus on another model. Only the explicit probe is offered.";

/// ENE targets other than the keyboard. Writes are typed separately below so a
/// button write cannot be represented.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LightingTarget {
    Lid,
    Button,
}

impl LightingTarget {
    /// The exact names accepted by `ene_rgb::discover_target`.
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Lid => "lid",
            Self::Button => "button",
        }
    }

    pub fn parse(value: &str) -> Result<Self, String> {
        match value {
            "lid" => Ok(Self::Lid),
            "button" => Ok(Self::Button),
            _ => Err("Probe target must be lid or button.".into()),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LightingRequest {
    /// Static color addressed to all four keyboard zones.
    Keyboard { color: RgbColor, brightness: u8 },
    Zone {
        zone: u8,
        color: RgbColor,
        brightness: u8,
    },
    Effect {
        effect: String,
        color: RgbColor,
        brightness: u8,
        speed: u8,
        direction: u8,
    },
    /// Cover logo static color. Only when the live capability response lists static.
    LidStatic { color: RgbColor, brightness: u8 },
}

impl LightingRequest {
    pub const fn brightness(&self) -> u8 {
        match self {
            Self::Keyboard { brightness, .. }
            | Self::Zone { brightness, .. }
            | Self::Effect { brightness, .. }
            | Self::LidStatic { brightness, .. } => *brightness,
        }
    }

    pub const fn targets_lid(&self) -> bool {
        matches!(self, Self::LidStatic { .. })
    }
}

/// Project-level bounds for the logo. The adapter may be stricter.
pub fn validate_lid(request: &LightingRequest) -> Result<(), String> {
    if request.brightness() > 100 {
        return Err("Brightness must be between 0 and 100.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const RGB: RgbColor = RgbColor { r: 1, g: 2, b: 3 };

    #[test]
    fn only_two_named_targets() {
        assert_eq!(LightingTarget::parse("lid"), Ok(LightingTarget::Lid));
        assert_eq!(LightingTarget::parse("button"), Ok(LightingTarget::Button));
        for value in ["keyboard", "Lid", "lid ", "0x83", "logo", ""] {
            assert!(LightingTarget::parse(value).is_err(), "{value:?}");
        }
    }

    #[test]
    fn lid_static_only() {
        let lid = LightingRequest::LidStatic {
            color: RGB,
            brightness: 100,
        };
        assert!(validate_lid(&lid).is_ok() && lid.targets_lid());
        assert!(!LightingRequest::Keyboard {
            color: RGB,
            brightness: 1
        }
        .targets_lid());
    }
}
