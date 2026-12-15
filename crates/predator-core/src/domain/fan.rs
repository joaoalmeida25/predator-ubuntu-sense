//! Fan requests as percent pairs, CPU first then GPU.
//!
//! The `0,0` (firmware automatic) and `100,100` (maximum) pairs are documented
//! by the Linuwu-Sense project for `predator_sense/fan_speed`:
//! <https://github.com/0x7375646F/Linuwu-Sense>. The manual floor is a project
//! safety policy, not a hardware fact.

use serde::{Deserialize, Serialize};

/// No manual request may go below this. Firmware automatic remains the only
/// way to run either fan slower.
pub const MANUAL_MIN_PERCENT: u8 = 50;
pub const MAX_PERCENT: u8 = 100;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct FanPair {
    pub cpu: u8,
    pub gpu: u8,
}

impl FanPair {
    pub const AUTO: Self = Self { cpu: 0, gpu: 0 };
    pub const MAX: Self = Self {
        cpu: MAX_PERCENT,
        gpu: MAX_PERCENT,
    };

    /// Accepts exactly `cpu,gpu` with optional surrounding whitespace.
    pub fn parse_reading(text: &str) -> Option<Self> {
        let (cpu, gpu) = text.trim().split_once(',')?;
        let value = |part: &str| {
            (!part.is_empty() && part.len() <= 3 && part.bytes().all(|b| b.is_ascii_digit()))
                .then(|| part.parse::<u8>().ok())
                .flatten()
                .filter(|v| *v <= MAX_PERCENT)
        };
        Some(Self {
            cpu: value(cpu)?,
            gpu: value(gpu)?,
        })
    }

    pub fn is_valid(self) -> bool {
        self.cpu <= MAX_PERCENT && self.gpu <= MAX_PERCENT
    }

    /// Name of the setting. A mixed or partial pair is `manual`.
    pub fn mode(self) -> &'static str {
        match self {
            Self::AUTO => "auto",
            Self::MAX => "max",
            _ => "manual",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FanRequest {
    Auto,
    Max,
    Manual(FanPair),
}

impl FanRequest {
    pub fn parse(mode: &str, cpu: Option<u8>, gpu: Option<u8>) -> Result<Self, String> {
        match (mode, cpu, gpu) {
            ("auto", None, None) => Ok(Self::Auto),
            ("max", None, None) => Ok(Self::Max),
            ("manual", Some(cpu), Some(gpu)) => Self::manual(cpu, gpu),
            ("auto" | "max", ..) => Err("Automatic and maximum modes take no values.".into()),
            ("manual", ..) => Err("Manual mode needs both CPU and GPU percentages.".into()),
            _ => Err("Invalid fan mode.".into()),
        }
    }

    pub fn manual(cpu: u8, gpu: u8) -> Result<Self, String> {
        let range = MANUAL_MIN_PERCENT..=MAX_PERCENT;
        if !range.contains(&cpu) || !range.contains(&gpu) {
            return Err(format!(
                "Manual fan values must be between {MANUAL_MIN_PERCENT} and {MAX_PERCENT}."
            ));
        }
        Ok(Self::Manual(FanPair { cpu, gpu }))
    }

    pub fn pair(self) -> FanPair {
        match self {
            Self::Auto => FanPair::AUTO,
            Self::Max => FanPair::MAX,
            Self::Manual(pair) => pair,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn manual_never_goes_below_the_floor_or_mixes_with_auto() {
        for (cpu, gpu) in [(0, 0), (0, 60), (60, 0), (49, 60), (60, 49), (101, 60)] {
            assert!(FanRequest::manual(cpu, gpu).is_err(), "{cpu},{gpu}");
        }
        assert_eq!(
            FanRequest::manual(50, 100).unwrap().pair(),
            FanPair { cpu: 50, gpu: 100 }
        );
    }

    #[test]
    fn modes_and_values_must_agree() {
        assert_eq!(
            FanRequest::parse("auto", None, None).unwrap(),
            FanRequest::Auto
        );
        assert!(FanRequest::parse("auto", Some(60), Some(60)).is_err());
        assert!(FanRequest::parse("manual", Some(60), None).is_err());
        assert!(FanRequest::parse("silent", None, None).is_err());
    }

    #[test]
    fn readings_are_strict() {
        assert_eq!(FanPair::parse_reading("0,0\n"), Some(FanPair::AUTO));
        assert_eq!(FanPair::parse_reading("100,100"), Some(FanPair::MAX));
        for text in ["", "50", "50,", "50,60,70", "+50,60", "50, 60", "101,0"] {
            assert_eq!(FanPair::parse_reading(text), None, "{text:?}");
        }
    }
}
