//! A saved curve is configuration only. Nothing reads it to control hardware.
use super::storage::{self, Document};
use predator_core::domain::{
    fan::FanPair,
    fan_curve::FanCurve,
    fan_curve_runtime::{Command, Controller, Event, Mode, Phase, Prerequisites, Reason, Sample},
    gate::{Gates, GATED},
};
use std::time::{Duration, Instant};
use tauri::AppHandle;

#[derive(serde::Serialize)]
pub struct Preview {
    phase: Phase,
    proposed: Option<FanPair>,
    reason: Option<Reason>,
}

// Single fresh observation, no retained controller, acknowledgment or write.
fn preview(curve: FanCurve, now: Duration, event: Event) -> Preview {
    let mut controller = Controller::new(curve, Mode::Shadow, Prerequisites::platform());
    controller.start(Duration::ZERO);
    let (proposed, reason) = match controller.handle(now, event) {
        Command::None => (None, None),
        Command::Request { request, reason } => (Some(request.pair()), Some(reason)),
    };
    Preview {
        phase: controller.phase(),
        proposed,
        reason,
    }
}

#[tauri::command]
pub async fn preview_fan_curve(curve: FanCurve) -> Result<Preview, String> {
    if !Gates::compiled().fan_curve {
        return Err(GATED.into());
    }
    curve.validate()?;
    super::command_runner::blocking(move || {
        let started = Instant::now();
        let state = super::control::snapshot()?;
        let event = if state.runtime.mutation_hold {
            Event::Hold
        } else {
            Event::Sample(Sample {
                taken_at: Duration::ZERO,
                cpu_c: state.telemetry.cpu_temperature_c,
                gpu_c: state.telemetry.gpu_temperature_c,
                ac_connected: state.telemetry.ac_connected,
            })
        };
        Ok(preview(curve, started.elapsed(), event))
    })
    .await
}

impl Document for FanCurve {
    const FILE: &'static str = "fan-curve.json";
    fn validate(&self) -> Result<(), String> {
        FanCurve::validate(self)
    }
}

#[tauri::command]
pub fn get_fan_curve(app: AppHandle) -> Result<FanCurve, String> {
    storage::load(&app)
}

#[tauri::command]
pub fn save_fan_curve(app: AppHandle, curve: FanCurve) -> Result<FanCurve, String> {
    curve.validate()?;
    storage::update(&app, |current: &mut FanCurve| {
        *current = curve;
        Ok(current.clone())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shadow_never_proposes_a_manual_pair_on_hold_or_stale_input() {
        let sample = Event::Sample(Sample {
            taken_at: Duration::ZERO,
            cpu_c: Some(80.),
            gpu_c: Some(80.),
            ac_connected: Some(true),
        });
        let run =
            |seconds, event| preview(FanCurve::default(), Duration::from_secs(seconds), event);
        assert_eq!(run(0, Event::Hold).proposed, None);
        assert_eq!(run(7, sample).proposed, Some(FanPair::AUTO));
        assert_eq!(run(0, sample).proposed, Some(FanPair { cpu: 70, gpu: 70 }));
        assert!(Prerequisites::platform().blocker().is_some());
    }
}
