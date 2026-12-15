//! Fan curve configuration and a pure evaluation policy.
//!
//! Nothing here touches hardware. `fan_curve_runtime` holds the bounded
//! controller that consumes this configuration. Its write path is blocked: no
//! driver watchdog shows that a stalled, killed or suspended controller cannot
//! strand a manual value.

use super::fan::{FanRequest, MANUAL_MIN_PERCENT, MAX_PERCENT};
use serde::{Deserialize, Serialize};

pub const MIN_POINTS: usize = 2;
pub const MAX_POINTS: usize = 8;
pub const MIN_TEMPERATURE_C: u8 = 30;
pub const MAX_TEMPERATURE_C: u8 = 90;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CurvePoint {
    pub temperature_c: u8,
    pub percent: u8,
}

/// Controller limits stored with the curve. Older files without it load with
/// the defaults.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CurvePolicy {
    /// A step down needs the temperature this far below the step's threshold.
    pub hysteresis_c: u8,
    /// Minimum time between a change and a later step down.
    pub min_dwell_seconds: u16,
    /// A sample older than this returns control to firmware automatic.
    pub stale_after_seconds: u16,
    /// Either reading at or above this requests maximum while the controller owns the fans.
    pub max_temperature_c: u8,
}

pub const HYSTERESIS_C: std::ops::RangeInclusive<u8> = 1..=10;
pub const DWELL_SECONDS: std::ops::RangeInclusive<u16> = 5..=300;
pub const STALE_SECONDS: std::ops::RangeInclusive<u16> = 2..=30;
pub const OVER_TEMPERATURE_C: std::ops::RangeInclusive<u8> = 75..=95;

impl Default for CurvePolicy {
    fn default() -> Self {
        Self {
            hysteresis_c: 4,
            min_dwell_seconds: 15,
            stale_after_seconds: 6,
            max_temperature_c: 90,
        }
    }
}

impl CurvePolicy {
    pub fn validate(&self) -> Result<(), String> {
        if !HYSTERESIS_C.contains(&self.hysteresis_c)
            || !DWELL_SECONDS.contains(&self.min_dwell_seconds)
            || !STALE_SECONDS.contains(&self.stale_after_seconds)
            || !OVER_TEMPERATURE_C.contains(&self.max_temperature_c)
        {
            return Err("Curve limits need hysteresis 1–10 °C, dwell 5–300 s, stale limit 2–30 s and maximum temperature 75–95 °C.".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FanCurve {
    pub cpu: Vec<CurvePoint>,
    pub gpu: Vec<CurvePoint>,
    #[serde(default)]
    pub policy: CurvePolicy,
}

impl Default for FanCurve {
    fn default() -> Self {
        let points = || {
            [(60, 50), (75, 70), (90, 100)]
                .map(|(temperature_c, percent)| CurvePoint {
                    temperature_c,
                    percent,
                })
                .to_vec()
        };
        Self {
            cpu: points(),
            gpu: points(),
            policy: CurvePolicy::default(),
        }
    }
}

fn validate_points(points: &[CurvePoint]) -> Result<(), String> {
    if !(MIN_POINTS..=MAX_POINTS).contains(&points.len()) {
        return Err(format!("A curve needs {MIN_POINTS}–{MAX_POINTS} points."));
    }
    for point in points {
        if !(MIN_TEMPERATURE_C..=MAX_TEMPERATURE_C).contains(&point.temperature_c)
            || !(MANUAL_MIN_PERCENT..=MAX_PERCENT).contains(&point.percent)
        {
            return Err(format!(
                "Curve points need {MIN_TEMPERATURE_C}–{MAX_TEMPERATURE_C} °C and {MANUAL_MIN_PERCENT}–{MAX_PERCENT}%."
            ));
        }
    }
    if points.windows(2).any(|pair| {
        pair[1].temperature_c <= pair[0].temperature_c || pair[1].percent < pair[0].percent
    }) {
        return Err("Temperatures must rise and fan speed must not fall.".into());
    }
    if points.last().is_none_or(|p| p.percent != MAX_PERCENT) {
        return Err("The last point must reach 100%.".into());
    }
    Ok(())
}

/// `None` means "leave this fan to the firmware".
fn target(points: &[CurvePoint], temperature: Option<f64>) -> Option<u8> {
    let temperature = temperature.filter(|t| (0.0..=150.0).contains(t))?;
    let first = points.first()?;
    if temperature < f64::from(first.temperature_c) {
        return None;
    }
    // Step up only. The highest reached point wins.
    points
        .iter()
        .rev()
        .find(|p| temperature >= f64::from(p.temperature_c))
        .map(|p| p.percent)
}

impl FanCurve {
    pub fn validate(&self) -> Result<(), String> {
        validate_points(&self.cpu)?;
        validate_points(&self.gpu)?;
        self.policy.validate()
    }

    /// Fails toward firmware automatic. A missing or implausible reading, or a
    /// temperature below the first point on either side, never yields a manual
    /// value because the driver takes both fans as one pair.
    pub fn evaluate(&self, cpu_c: Option<f64>, gpu_c: Option<f64>) -> FanRequest {
        if self.validate().is_err() {
            return FanRequest::Auto;
        }
        match (target(&self.cpu, cpu_c), target(&self.gpu, gpu_c)) {
            (Some(cpu), Some(gpu)) => FanRequest::manual(cpu, gpu).unwrap_or(FanRequest::Auto),
            _ => FanRequest::Auto,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::fan::FanPair;

    #[test]
    fn uncertainty_returns_control_to_firmware() {
        let curve = FanCurve::default();
        curve.validate().unwrap();
        for (cpu, gpu) in [
            (None, Some(70.0)),
            (Some(70.0), None),
            (Some(f64::NAN), Some(70.0)),
            (Some(999.0), Some(70.0)),
            (Some(59.0), Some(95.0)),
        ] {
            assert_eq!(curve.evaluate(cpu, gpu), FanRequest::Auto);
        }
        assert_eq!(
            curve.evaluate(Some(75.0), Some(120.0)),
            FanRequest::Manual(FanPair { cpu: 70, gpu: 100 })
        );
    }

    #[test]
    fn rejects_unsafe_shapes() {
        let point = |temperature_c, percent| CurvePoint {
            temperature_c,
            percent,
        };
        for points in [
            vec![point(60, 100)],
            vec![point(60, 49), point(90, 100)],
            vec![point(60, 80), point(70, 70), point(90, 100)],
            vec![point(60, 60), point(60, 100)],
            vec![point(60, 60), point(91, 100)],
            vec![point(60, 60), point(90, 99)],
        ] {
            let curve = FanCurve {
                cpu: points,
                ..FanCurve::default()
            };
            assert!(curve.validate().is_err());
            assert_eq!(curve.evaluate(Some(80.0), Some(80.0)), FanRequest::Auto);
        }
    }

    #[test]
    fn older_files_load_with_default_limits() {
        let old = r#"{"cpu":[{"temperatureC":60,"percent":50},{"temperatureC":90,"percent":100}],
            "gpu":[{"temperatureC":60,"percent":50},{"temperatureC":90,"percent":100}]}"#;
        let curve: FanCurve = serde_json::from_str(old).unwrap();
        assert_eq!(curve.policy, CurvePolicy::default());
        curve.validate().unwrap();
        assert!(
            serde_json::from_str::<FanCurve>(&old.replace("\"gpu\"", "\"extra\":1,\"gpu\""))
                .is_err()
        );
    }

    #[test]
    fn policy_limits_are_bounded() {
        let base = CurvePolicy::default();
        base.validate().unwrap();
        for policy in [
            CurvePolicy {
                hysteresis_c: 0,
                ..base
            },
            CurvePolicy {
                hysteresis_c: 11,
                ..base
            },
            CurvePolicy {
                min_dwell_seconds: 4,
                ..base
            },
            CurvePolicy {
                stale_after_seconds: 31,
                ..base
            },
            CurvePolicy {
                max_temperature_c: 96,
                ..base
            },
            CurvePolicy {
                max_temperature_c: 74,
                ..base
            },
        ] {
            assert!(policy.validate().is_err(), "{policy:?}");
            let curve = FanCurve {
                policy,
                ..FanCurve::default()
            };
            assert_eq!(curve.evaluate(Some(80.0), Some(80.0)), FanRequest::Auto);
        }
    }
}
