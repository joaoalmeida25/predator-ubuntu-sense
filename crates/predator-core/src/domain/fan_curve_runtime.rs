//! Bounded fan curve controller.
//!
//! A pure state machine. The caller supplies monotonic time and events and
//! receives at most one proposed command at a time. Nothing here performs I/O.
//!
//! **No live executor exists.** `Prerequisites` records why. No watchdog or
//! deadman is documented for `predator_sense/fan_speed`
//! (<https://github.com/0x7375646F/Linuwu-Sense>), so a crash, kill, hang,
//! suspend or reboot could leave a manual pair with nothing restoring firmware
//! control. Every fan write also needs interactive administrator
//! authentication, and no unattended route may be added. `Mode::Shadow` runs
//! the same logic for display with simulated acknowledgments and never writes.
//!
//! Semantics, in priority order:
//! - Hold, a failed or mismatched write: `Halted`. Terminal. No retry. A new
//!   controller is needed after administrator review.
//! - One request in flight at a time. Stop and suspend arriving meanwhile are
//!   latched and handled after the acknowledgment.
//! - Stale, future-dated, missing or implausible samples, clock regression,
//!   battery power or unknown AC: request firmware automatic and enter
//!   `Recovering`. Firmware owns the fans there.
//! - Suspend: request automatic, then ignore samples until resume. Resume
//!   enters `Recovering` with no carried-over samples.
//! - Recovery back to the curve needs continuous fresh, plausible samples on AC
//!   for the longer of the dwell time and twice the stale limit.
//! - While following on AC, either temperature at or above the configured
//!   maximum requests maximum immediately.
//! - Rises apply immediately. Steps down need the dwell time and the
//!   temperature below the step's threshold by the hysteresis. Other proposals
//!   are at least `MIN_WRITE_INTERVAL` apart.

use super::{
    fan::{FanRequest, MAX_PERCENT},
    fan_curve::FanCurve,
    gate::Gates,
};
use serde::Serialize;
use std::time::Duration;

pub const MIN_WRITE_INTERVAL: Duration = Duration::from_secs(2);
pub const NO_WATCHDOG: &str = "Fan curve runtime blocked. predator_sense/fan_speed has no documented watchdog or deadman, so a crash, kill, hang, suspend or reboot could leave a manual pair with nothing restoring firmware control.";
pub const NO_AUTHORIZATION: &str = "Fan curve runtime blocked. Every fan write needs interactive administrator authentication, and no unattended route may be added.";
pub const NOT_GATED: &str = "Fan curve runtime blocked. This build does not include the candidate curve and manual fan gates.";
pub const INVALID_CURVE: &str = "Fan curve runtime blocked. The saved curve is invalid.";

/// Safety properties of the platform, each of which must be shown on the
/// target machine before a live executor may exist.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Prerequisites {
    /// `candidate-fan-curve` and `candidate-fan-manual`.
    pub gate: bool,
    /// Firmware or driver returns to automatic when the controller stops refreshing.
    pub driver_watchdog: bool,
    /// A write path with no per-step interactive prompt and no unauthenticated route.
    pub unattended_authorization: bool,
}

impl Prerequisites {
    /// What has been shown for PHN16-73: neither safety property.
    pub fn platform() -> Self {
        let gates = Gates::compiled();
        Self {
            gate: gates.fan_curve && gates.fan_manual,
            driver_watchdog: false,
            unattended_authorization: false,
        }
    }

    pub fn blocker(self) -> Option<&'static str> {
        if !self.gate {
            Some(NOT_GATED)
        } else if !self.driver_watchdog {
            Some(NO_WATCHDOG)
        } else if !self.unattended_authorization {
            Some(NO_AUTHORIZATION)
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Mode {
    /// Would execute through the lifecycle path. Requires every prerequisite.
    Live,
    /// Display only. Acknowledgments are simulated by the caller.
    Shadow,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Sample {
    /// Monotonic time the readings were taken.
    pub taken_at: Duration,
    pub cpu_c: Option<f64>,
    pub gpu_c: Option<f64>,
    pub ac_connected: Option<bool>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Event {
    Sample(Sample),
    /// Time passed with no sample. Detects a stalled sampler.
    Tick,
    /// logind `PrepareForSleep(true)`.
    Suspending,
    /// logind `PrepareForSleep(false)`.
    Resumed,
    /// A lifecycle hold or unresolved write was observed.
    Hold,
    /// Explicit user stop.
    Stop,
    /// The in-flight request completed with verified readback.
    Applied(FanRequest),
    /// The in-flight request failed or is uncertain.
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    Stopped,
    Blocked,
    Following,
    Recovering,
    Suspended,
    Halted,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Reason {
    Curve,
    OverTemperature,
    StaleSample,
    MissingReading,
    OnBattery,
    ClockError,
    Suspend,
    Stop,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Command {
    None,
    Request { request: FanRequest, reason: Reason },
}

#[derive(Debug, Clone)]
pub struct Controller {
    curve: FanCurve,
    mode: Mode,
    phase: Phase,
    blocker: Option<&'static str>,
    /// Last request acknowledged with verified readback. `None` is unknown.
    applied: Option<FanRequest>,
    in_flight: Option<FanRequest>,
    pending_stop: bool,
    pending_suspend: bool,
    last_proposal: Option<Duration>,
    last_change: Option<Duration>,
    last_sample: Option<Duration>,
    healthy_since: Option<Duration>,
    started_at: Duration,
    now: Duration,
}

fn level(request: FanRequest) -> (u8, u8) {
    let pair = request.pair();
    (pair.cpu, pair.gpu)
}

/// Normalized so that equal levels compare equal.
fn to_request((cpu, gpu): (u8, u8)) -> FanRequest {
    match (cpu, gpu) {
        (0, 0) => FanRequest::Auto,
        (MAX_PERCENT, MAX_PERCENT) => FanRequest::Max,
        // Unreachable by construction. Maximum cooling is the safe fallback.
        _ => FanRequest::manual(cpu, gpu).unwrap_or(FanRequest::Max),
    }
}

fn plausible(reading: Option<f64>) -> Option<f64> {
    reading.filter(|v| v.is_finite() && (0.0..=150.0).contains(v))
}

impl Controller {
    pub fn new(curve: FanCurve, mode: Mode, prerequisites: Prerequisites) -> Self {
        let blocker = match (curve.validate(), mode) {
            (Err(_), _) => Some(INVALID_CURVE),
            (Ok(()), Mode::Live) => prerequisites.blocker(),
            (Ok(()), Mode::Shadow) => None,
        };
        Self {
            curve,
            mode,
            phase: Phase::Stopped,
            blocker,
            applied: None,
            in_flight: None,
            pending_stop: false,
            pending_suspend: false,
            last_proposal: None,
            last_change: None,
            last_sample: None,
            healthy_since: None,
            started_at: Duration::ZERO,
            now: Duration::ZERO,
        }
    }

    pub fn mode(&self) -> Mode {
        self.mode
    }

    pub fn phase(&self) -> Phase {
        self.phase
    }

    pub fn blocker(&self) -> Option<&'static str> {
        self.blocker
    }

    pub fn applied(&self) -> Option<FanRequest> {
        self.applied
    }

    /// Begins following. A halted controller never restarts.
    pub fn start(&mut self, now: Duration) {
        self.now = self.now.max(now);
        if matches!(
            self.phase,
            Phase::Halted | Phase::Following | Phase::Recovering
        ) {
            return;
        }
        if self.blocker.is_some() {
            self.phase = Phase::Blocked;
            return;
        }
        self.phase = Phase::Following;
        self.started_at = self.now;
        self.applied = None;
        self.last_sample = None;
        self.healthy_since = None;
    }

    pub fn handle(&mut self, now: Duration, event: Event) -> Command {
        let clock_error = now < self.now;
        self.now = self.now.max(now);
        if let Some(requested) = self.in_flight {
            return self.settle(requested, event);
        }
        if !matches!(
            self.phase,
            Phase::Following | Phase::Recovering | Phase::Suspended
        ) {
            return Command::None;
        }
        if clock_error {
            return self.unsafe_input(Reason::ClockError);
        }
        match event {
            Event::Hold | Event::Failed => self.halt(),
            Event::Applied(_) => Command::None,
            Event::Stop => self.finish(),
            Event::Suspending => self.suspend(),
            Event::Resumed => {
                if self.phase == Phase::Suspended {
                    self.phase = Phase::Recovering;
                    self.started_at = self.now;
                    self.last_sample = None;
                    self.healthy_since = None;
                }
                Command::None
            }
            Event::Tick => {
                if self.phase != Phase::Suspended && self.stale() {
                    self.unsafe_input(Reason::StaleSample)
                } else {
                    Command::None
                }
            }
            Event::Sample(sample) => self.sample(sample),
        }
    }

    fn settle(&mut self, requested: FanRequest, event: Event) -> Command {
        match event {
            Event::Applied(request) if request == requested => {
                self.in_flight = None;
                self.applied = Some(request);
                self.last_change = Some(self.now);
                if std::mem::take(&mut self.pending_stop) {
                    self.pending_suspend = false;
                    return self.finish();
                }
                if std::mem::take(&mut self.pending_suspend) {
                    return self.suspend();
                }
                Command::None
            }
            Event::Applied(_) | Event::Failed | Event::Hold => self.halt(),
            Event::Stop => {
                self.pending_stop = true;
                Command::None
            }
            Event::Suspending => {
                self.pending_suspend = true;
                Command::None
            }
            // One request at a time. Later samples arrive after the acknowledgment.
            _ => Command::None,
        }
    }

    fn halt(&mut self) -> Command {
        self.phase = Phase::Halted;
        self.in_flight = None;
        self.pending_stop = false;
        self.pending_suspend = false;
        Command::None
    }

    fn finish(&mut self) -> Command {
        let command = self.propose(FanRequest::Auto, Reason::Stop, true);
        self.phase = Phase::Stopped;
        command
    }

    fn suspend(&mut self) -> Command {
        if self.phase == Phase::Stopped {
            return Command::None;
        }
        self.phase = Phase::Suspended;
        self.healthy_since = None;
        self.propose(FanRequest::Auto, Reason::Suspend, true)
    }

    fn stale(&self) -> bool {
        let limit = Duration::from_secs(self.curve.policy.stale_after_seconds.into());
        let last = self.last_sample.unwrap_or(self.started_at);
        self.now.saturating_sub(last) > limit
    }

    fn propose(&mut self, request: FanRequest, reason: Reason, urgent: bool) -> Command {
        if self.applied == Some(request) {
            return Command::None;
        }
        if !urgent
            && self
                .last_proposal
                .is_some_and(|at| self.now.saturating_sub(at) < MIN_WRITE_INTERVAL)
        {
            return Command::None;
        }
        self.in_flight = Some(request);
        self.last_proposal = Some(self.now);
        Command::Request { request, reason }
    }

    fn unsafe_input(&mut self, reason: Reason) -> Command {
        self.healthy_since = None;
        if self.phase == Phase::Suspended {
            return Command::None;
        }
        self.phase = Phase::Recovering;
        self.propose(FanRequest::Auto, reason, true)
    }

    fn sample(&mut self, sample: Sample) -> Command {
        if self.phase == Phase::Suspended {
            return Command::None;
        }
        let policy = self.curve.policy;
        let stale_after = Duration::from_secs(policy.stale_after_seconds.into());
        if sample.taken_at > self.now || self.last_sample.is_some_and(|t| sample.taken_at < t) {
            return self.unsafe_input(Reason::ClockError);
        }
        if self.now - sample.taken_at > stale_after {
            return self.unsafe_input(Reason::StaleSample);
        }
        let (Some(cpu), Some(gpu)) = (plausible(sample.cpu_c), plausible(sample.gpu_c)) else {
            return self.unsafe_input(Reason::MissingReading);
        };
        self.last_sample = Some(sample.taken_at);
        if sample.ac_connected != Some(true) {
            return self.unsafe_input(Reason::OnBattery);
        }
        let hot = f64::from(policy.max_temperature_c);
        if self.phase == Phase::Following && (cpu >= hot || gpu >= hot) {
            return self.propose(FanRequest::Max, Reason::OverTemperature, true);
        }
        let healthy_since = *self.healthy_since.get_or_insert(self.now);
        if self.phase == Phase::Recovering {
            let recover_after = Duration::from_secs(u64::from(
                policy
                    .min_dwell_seconds
                    .max(policy.stale_after_seconds.saturating_mul(2)),
            ));
            if self.now - healthy_since < recover_after {
                return Command::None;
            }
            self.phase = Phase::Following;
        }
        self.follow(cpu, gpu)
    }

    fn follow(&mut self, cpu: f64, gpu: f64) -> Command {
        let policy = self.curve.policy;
        let target = level(self.curve.evaluate(Some(cpu), Some(gpu)));
        let Some(applied) = self.applied else {
            return self.propose(to_request(target), Reason::Curve, true);
        };
        let current = level(applied);
        let rising = target.0 > current.0 || target.1 > current.1;
        let desired = if rising {
            (target.0.max(current.0), target.1.max(current.1))
        } else {
            let dwell = Duration::from_secs(policy.min_dwell_seconds.into());
            if self
                .last_change
                .is_some_and(|at| self.now.saturating_sub(at) < dwell)
            {
                return Command::None;
            }
            let margin = f64::from(policy.hysteresis_c);
            match self.curve.evaluate(Some(cpu + margin), Some(gpu + margin)) {
                FanRequest::Auto => (0, 0),
                relaxed => {
                    let relaxed = level(relaxed);
                    (current.0.min(relaxed.0), current.1.min(relaxed.1))
                }
            }
        };
        if desired == current {
            return Command::None;
        }
        self.propose(to_request(desired), Reason::Curve, rising)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::fan::FanPair;

    const ALL: Prerequisites = Prerequisites {
        gate: true,
        driver_watchdog: true,
        unattended_authorization: true,
    };

    fn s(seconds: u64) -> Duration {
        Duration::from_secs(seconds)
    }

    fn at(seconds: u64, cpu: f64, gpu: f64) -> Event {
        Event::Sample(Sample {
            taken_at: s(seconds),
            cpu_c: Some(cpu),
            gpu_c: Some(gpu),
            ac_connected: Some(true),
        })
    }

    fn manual(cpu: u8, gpu: u8) -> FanRequest {
        FanRequest::Manual(FanPair { cpu, gpu })
    }

    fn request(request: FanRequest, reason: Reason) -> Command {
        Command::Request { request, reason }
    }

    /// Following, with `applied` acknowledged at t=1.
    fn following(applied: FanRequest) -> Controller {
        let mut c = Controller::new(FanCurve::default(), Mode::Live, ALL);
        c.start(s(0));
        let (cpu, gpu) = match applied {
            FanRequest::Max => (95.0, 95.0),
            _ => {
                let (cpu, gpu) = level(applied);
                // Temperatures that evaluate to each level on the default curve.
                let t = |p| match p {
                    0 => 40.0,
                    50 => 62.0,
                    70 => 76.0,
                    _ => 89.0,
                };
                (t(cpu), t(gpu))
            }
        };
        assert_eq!(
            c.handle(s(1), at(1, cpu, gpu)),
            request(applied, Reason::Curve)
        );
        assert_eq!(c.handle(s(1), Event::Applied(applied)), Command::None);
        c
    }

    #[test]
    fn live_mode_is_blocked_on_this_platform() {
        for prerequisites in [
            Prerequisites::default(),
            Prerequisites {
                gate: true,
                ..Prerequisites::default()
            },
            Prerequisites {
                gate: true,
                driver_watchdog: true,
                unattended_authorization: false,
            },
            Prerequisites::platform(),
        ] {
            let mut c = Controller::new(FanCurve::default(), Mode::Live, prerequisites);
            c.start(s(0));
            assert_eq!(c.phase(), Phase::Blocked);
            assert!(c.blocker().is_some());
            for event in [
                at(1, 95.0, 95.0),
                Event::Tick,
                Event::Stop,
                Event::Suspending,
            ] {
                assert_eq!(c.handle(s(1), event), Command::None);
            }
        }
        let platform = Prerequisites::platform();
        assert!(!platform.driver_watchdog && !platform.unattended_authorization);
    }

    #[test]
    fn invalid_curve_blocks_even_shadow() {
        let mut curve = FanCurve::default();
        curve.cpu.clear();
        let mut c = Controller::new(curve, Mode::Shadow, ALL);
        c.start(s(0));
        assert_eq!(c.phase(), Phase::Blocked);
        assert_eq!(c.blocker(), Some(INVALID_CURVE));
        let mut shadow =
            Controller::new(FanCurve::default(), Mode::Shadow, Prerequisites::default());
        shadow.start(s(0));
        assert_eq!(shadow.phase(), Phase::Following);
    }

    #[test]
    fn hysteresis_and_dwell_bound_steps_down() {
        let mut c = following(manual(70, 70));
        // Below the 75 °C step but within dwell.
        assert_eq!(c.handle(s(2), at(2, 73.0, 73.0)), Command::None);
        // Dwell passed, but 73 + 4 still reaches the 75 °C step.
        assert_eq!(c.handle(s(20), at(20, 73.0, 73.0)), Command::None);
        // 70 + 4 is below 75 °C.
        assert_eq!(
            c.handle(s(40), at(40, 70.0, 70.0)),
            request(manual(50, 50), Reason::Curve)
        );
        assert_eq!(
            c.handle(s(40), Event::Applied(manual(50, 50))),
            Command::None
        );
        // Rises are immediate, even inside dwell.
        assert_eq!(
            c.handle(s(41), at(41, 76.0, 62.0)),
            request(manual(70, 50), Reason::Curve)
        );
    }

    #[test]
    fn over_temperature_requests_maximum_immediately() {
        let mut c = following(manual(50, 50));
        assert_eq!(
            c.handle(s(2), at(2, 91.0, 60.0)),
            request(FanRequest::Max, Reason::OverTemperature)
        );
        c.handle(s(2), Event::Applied(FanRequest::Max));
        assert_eq!(c.handle(s(3), at(3, 92.0, 60.0)), Command::None);
    }

    #[test]
    fn unsafe_inputs_return_to_firmware_and_recover_slowly() {
        for event in [
            at(1, 70.0, 70.0), // stale at t=10
            Event::Sample(Sample {
                taken_at: s(10),
                cpu_c: None,
                gpu_c: Some(70.0),
                ac_connected: Some(true),
            }),
            Event::Sample(Sample {
                taken_at: s(10),
                cpu_c: Some(f64::NAN),
                gpu_c: Some(70.0),
                ac_connected: Some(true),
            }),
            Event::Sample(Sample {
                taken_at: s(10),
                cpu_c: Some(70.0),
                gpu_c: Some(70.0),
                ac_connected: Some(false),
            }),
            Event::Sample(Sample {
                taken_at: s(10),
                cpu_c: Some(70.0),
                gpu_c: Some(70.0),
                ac_connected: None,
            }),
            Event::Sample(Sample {
                taken_at: s(11),
                cpu_c: Some(70.0),
                gpu_c: Some(70.0),
                ac_connected: Some(true),
            }),
        ] {
            let mut c = following(manual(70, 70));
            assert!(
                matches!(
                    c.handle(s(10), event),
                    Command::Request {
                        request: FanRequest::Auto,
                        ..
                    }
                ),
                "{event:?}"
            );
            assert_eq!(c.phase(), Phase::Recovering);
        }
        let mut c = following(manual(70, 70));
        c.handle(s(10), Event::Tick);
        c.handle(s(10), Event::Applied(FanRequest::Auto));
        // Firmware owns the fans until 15 s of healthy samples.
        assert_eq!(c.handle(s(11), at(11, 80.0, 80.0)), Command::None);
        assert_eq!(c.handle(s(20), at(20, 95.0, 95.0)), Command::None);
        assert_eq!(c.phase(), Phase::Recovering);
        assert_eq!(
            c.handle(s(26), at(26, 80.0, 80.0)),
            request(manual(70, 70), Reason::Curve)
        );
    }

    #[test]
    fn a_stalled_sampler_is_detected_by_tick() {
        let mut c = Controller::new(FanCurve::default(), Mode::Live, ALL);
        c.start(s(0));
        assert_eq!(c.handle(s(6), Event::Tick), Command::None);
        assert_eq!(
            c.handle(s(7), Event::Tick),
            request(FanRequest::Auto, Reason::StaleSample)
        );
    }

    #[test]
    fn suspend_restores_firmware_and_resume_starts_over() {
        let mut c = following(manual(70, 70));
        assert_eq!(
            c.handle(s(2), Event::Suspending),
            request(FanRequest::Auto, Reason::Suspend)
        );
        c.handle(s(2), Event::Applied(FanRequest::Auto));
        assert_eq!(c.handle(s(3), at(3, 95.0, 95.0)), Command::None);
        assert_eq!(c.handle(s(500), Event::Tick), Command::None);
        assert_eq!(c.handle(s(500), Event::Resumed), Command::None);
        assert_eq!(c.phase(), Phase::Recovering);
        assert_eq!(c.handle(s(501), at(501, 80.0, 80.0)), Command::None);
    }

    #[test]
    fn hold_and_failure_are_terminal_without_retry() {
        for terminal in [Event::Hold, Event::Failed] {
            let mut c = following(manual(70, 70));
            assert_eq!(c.handle(s(2), terminal), Command::None);
            assert_eq!(c.phase(), Phase::Halted);
            for event in [
                at(3, 95.0, 95.0),
                Event::Stop,
                Event::Tick,
                Event::Suspending,
            ] {
                assert_eq!(c.handle(s(3), event), Command::None);
            }
            c.start(s(4));
            assert_eq!(c.phase(), Phase::Halted);
        }
        let mut c = Controller::new(FanCurve::default(), Mode::Live, ALL);
        c.start(s(0));
        c.handle(s(1), at(1, 76.0, 76.0));
        assert_eq!(c.handle(s(1), Event::Failed), Command::None);
        assert_eq!(c.phase(), Phase::Halted);
        let mut c = Controller::new(FanCurve::default(), Mode::Live, ALL);
        c.start(s(0));
        c.handle(s(1), at(1, 76.0, 76.0));
        assert_eq!(
            c.handle(s(1), Event::Applied(FanRequest::Max)),
            Command::None
        );
        assert_eq!(c.phase(), Phase::Halted);
    }

    #[test]
    fn one_request_in_flight_and_latched_stop() {
        let mut c = Controller::new(FanCurve::default(), Mode::Live, ALL);
        c.start(s(0));
        c.handle(s(1), at(1, 76.0, 76.0));
        assert_eq!(c.handle(s(2), at(2, 95.0, 95.0)), Command::None);
        assert_eq!(c.handle(s(2), Event::Stop), Command::None);
        assert_eq!(
            c.handle(s(3), Event::Applied(manual(70, 70))),
            request(FanRequest::Auto, Reason::Stop)
        );
        assert_eq!(c.phase(), Phase::Stopped);
        assert_eq!(
            c.handle(s(3), Event::Applied(FanRequest::Auto)),
            Command::None
        );
        assert_eq!(c.applied(), Some(FanRequest::Auto));
        assert_eq!(c.handle(s(4), at(4, 95.0, 95.0)), Command::None);
    }

    #[test]
    fn clock_regression_is_unsafe() {
        let mut c = following(manual(70, 70));
        c.handle(s(10), at(10, 76.0, 76.0));
        assert_eq!(
            c.handle(s(5), at(5, 76.0, 76.0)),
            request(FanRequest::Auto, Reason::ClockError)
        );
    }

    #[test]
    fn stop_when_already_automatic_proposes_nothing() {
        let mut c = following(FanRequest::Auto);
        assert_eq!(c.handle(s(2), Event::Stop), Command::None);
        assert_eq!(c.phase(), Phase::Stopped);
    }
}
