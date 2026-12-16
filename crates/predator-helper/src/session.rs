use super::*;
use anyhow::{ensure, Context};
use predator_core::{
    adapters::telemetry::PackagePower,
    broker::{
        identity::Clients, monitor::Monitor, transport::Channel, Body, Frame, Routine, ENTRY,
    },
    domain::gate::Gates,
    lifecycle,
};
use std::{
    os::fd::AsFd,
    time::{Duration, Instant},
};

pub fn arguments(mut args: impl Iterator<Item = String>) -> Result<String> {
    ensure!(
        args.next().as_deref() == Some(ENTRY) && args.next().as_deref() == Some("--build-gates"),
        "Invalid session entrypoint"
    );
    let gates = args.next().context("Missing session gates")?;
    ensure!(args.next().is_none(), "Unexpected session arguments");
    Gates::compiled().check_peer(Some(&gates))?;
    Ok(gates)
}

fn command(op: Routine) -> Result<Commands> {
    let toggle = |enabled| {
        if enabled {
            ToggleCommand::On
        } else {
            ToggleCommand::Off
        }
    };
    let settings = |command| Commands::Settings { command };
    let lighting = |command| Commands::Lighting { command };
    let fan = |mode: &str, cpu, gpu| Commands::Fan {
        command: FanCommand::Set {
            mode: mode.into(),
            cpu,
            gpu,
        },
    };
    Ok(match op {
        Routine::Profile {
            profile,
            confirmed_profile,
        } => {
            ensure!(
                confirmed_profile == profile,
                "Confirm the requested profile"
            );
            Commands::Profile {
                command: ProfileCommand::Set {
                    profile: profile.parse().map_err(anyhow::Error::msg)?,
                    confirm_fan_effects: true,
                },
            }
        }
        Routine::FanAuto {} => fan("auto", None, None),
        Routine::FanMax {} => fan("max", None, None),
        Routine::FanManual { cpu, gpu } => fan("manual", Some(cpu), Some(gpu)),
        Routine::Keyboard { color, brightness } => {
            lighting(LightingCommand::Keyboard { color, brightness })
        }
        Routine::Lid { color, brightness } => {
            lighting(LightingCommand::LidStatic { color, brightness })
        }
        Routine::Zone {
            zone,
            color,
            brightness,
        } => lighting(LightingCommand::Zone {
            zone,
            color,
            brightness,
        }),
        Routine::Effect {
            effect,
            color,
            brightness,
            speed,
            direction,
        } => lighting(LightingCommand::Effect {
            effect,
            color,
            brightness,
            speed,
            direction,
        }),
        Routine::BootSound { enabled } => settings(SettingsCommand::BootSound {
            command: toggle(enabled),
        }),
        Routine::BacklightTimeout { enabled } => settings(SettingsCommand::BacklightTimeout {
            command: toggle(enabled),
        }),
        Routine::LcdOverride { enabled } => settings(SettingsCommand::LcdOverride {
            command: toggle(enabled),
        }),
        Routine::UsbCharging { level } => settings(SettingsCommand::UsbCharging {
            command: LevelCommand::Set { level },
        }),
        Routine::Limiter { enabled } => Commands::Battery {
            command: BatteryCommand::Limiter {
                command: toggle(enabled),
            },
        },
        Routine::CalibrationStop {} => Commands::Battery {
            command: BatteryCommand::Calibration {
                command: CalibrationCommand::Stop,
            },
        },
    })
}

pub fn serve(gates: &str) -> Result<()> {
    let socket = Channel::inherited()?;
    let desktop = socket.creator()?;
    let clients = Clients::authenticate(desktop)?;
    let mut monitor = Monitor::subscribe(desktop, clients.cli.peer.pid)?;
    // The launcher started its independent subscription before pkexec. Only
    // hand over after both subscriptions cover the same live session.
    let handoff = Channel::from_inherited(std::io::stdout().as_fd())?;
    ensure!(
        handoff.creator()? == clients.cli.peer,
        "Untrusted launcher channel"
    );
    handoff.send(&Frame::new(0, Body::MonitorReady {}))?;
    ensure!(
        matches!(
            handoff.expect(clients.cli.peer, 0, Duration::from_secs(3))?,
            Body::MonitorAck {}
        ),
        "Authorization interrupted"
    );
    monitor.check()?;
    socket.send(&Frame::new(
        0,
        Body::Ready {
            gates: gates.into(),
        },
    ))?;
    let mut next = 1u64;
    let mut power = PackagePower::default();
    loop {
        clients.desktop.alive()?;
        clients.cli.alive()?;
        monitor.poll()?;
        power.sample();
        if !socket.readable(Duration::from_millis(200))? {
            continue;
        }
        let id = next;
        next = next.checked_add(1).context("Session sequence exhausted")?;
        let body = socket.expect(desktop, id, Duration::ZERO)?;
        clients.check()?;
        monitor.check()?;
        let reply = match body {
            Body::ReadPower {} => Body::Power {
                watts: power.watts(Instant::now()),
            },
            Body::Write { operation } => {
                let ack = |phase, begin| -> Result<()> {
                    socket.send(&Frame::new(id, phase))?;
                    let reply = socket.expect(desktop, id, Duration::from_secs(2))?;
                    ensure!(
                        matches!(
                            (begin, reply),
                            (true, Body::BeginAck {}) | (false, Body::VerifiedAck {})
                        ),
                        "Unexpected mutation acknowledgment"
                    );
                    Ok(())
                };
                let mut output = String::new();
                let result = (|| -> Result<()> {
                    lifecycle::check_hold()?;
                    let cmd = command(operation)?;
                    ensure!(
                        routine_allowed(&cmd),
                        "Operation requires fresh authorization"
                    );
                    preflight(&cmd)?;
                    let monitor = std::cell::RefCell::new(&mut monitor);
                    let authorized = || -> Result<()> {
                        clients.check()?;
                        monitor.borrow_mut().check()
                    };
                    lifecycle::guarded_session(
                        authorized,
                        || ack(Body::Begin {}, true),
                        || execute(cmd, &mut output),
                        || ack(Body::Verified {}, false),
                    )
                })();
                match result {
                    Ok(()) => Body::Complete {
                        message: output.trim().to_owned(),
                    },
                    Err(e) => Body::Refused {
                        reason: e.to_string().chars().take(512).collect(),
                    },
                }
            }
            _ => anyhow::bail!("Invalid session request"),
        };
        socket.send(&Frame::new(id, reply))?;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn session_has_a_separate_exact_entrypoint_and_bound_profile_confirmation() {
        let args = |argv: Vec<&str>| arguments(argv.into_iter().map(str::to_owned));
        let gates = Gates::compiled().signature();
        assert!(args(vec![ENTRY, "--build-gates", &gates]).is_ok());
        for argv in [
            vec!["--routine-controls", "--build-gates", &gates],
            vec![ENTRY, "--build-gates", "different"],
            vec![ENTRY, "--build-gates", &gates, "compatibility"],
        ] {
            assert!(args(argv).is_err());
        }
        assert!(command(Routine::Profile {
            profile: "quiet".into(),
            confirmed_profile: "performance".into()
        })
        .is_err());
        assert!(routine_allowed(
            &command(Routine::CalibrationStop {}).unwrap()
        ));
    }
}
