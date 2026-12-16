use std::fmt::Write as _;
mod session;
use anyhow::Result;
use clap::{Parser, Subcommand, ValueEnum};
use predator_core::{
    adapters::{
        battery::{
            ensure_calibration_ready, get_battery_limiter, set_battery_calibration,
            set_battery_limiter,
        },
        device_settings::{
            get_backlight_timeout, get_boot_animation_sound, get_lcd_override, get_usb_charging,
            set_backlight_timeout, set_boot_animation_sound, set_lcd_override, set_usb_charging,
        },
        driver_runtime::{
            activity_label, ensure_driver_runtime_ready, initialize_driver_runtime,
            validate_driver_model, DriverRuntimeFeature,
        },
        fan, lighting, performance,
        performance::set_profile,
        sense::{self, Attribute},
    },
    domain::{
        battery::{CalibrationRequest, CALIBRATION_STARTED, CALIBRATION_STOPPED},
        control::USB_CHARGING_LEVELS,
        fan::FanRequest,
        lighting::{LightingRequest, LightingTarget, ACCEPTED, PROBED},
        performance::PerformanceProfile,
        rgb::RgbColor,
    },
};

#[derive(Parser)]
#[command(name = "predator-helper")]
#[command(about = "Privileged helper for Predator Ubuntu Sense")]
struct Cli {
    // Older binaries reject this flag before dispatching a write.
    #[arg(long = "contract-v2", hide = true)]
    contract_v2: bool,

    #[arg(long, hide = true, requires = "contract_v2")]
    routine_once: bool,

    #[arg(long, hide = true, requires = "contract_v2")]
    build_gates: Option<String>,

    // A v2 peer predating fail-closed state checks rejects this argument.
    #[arg(long, hide = true, requires = "build_gates")]
    require_hold_status: bool,

    #[arg(long, hide = true, requires = "contract_v2")]
    peer_r7: bool,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    #[command(hide = true)]
    Compatibility,
    /// Requires AC, Auto fans and independent fan recovery. Quiet and Eco request Auto before the profile write.
    Profile {
        #[command(subcommand)]
        command: ProfileCommand,
    },

    /// Manage battery features
    Battery {
        #[command(subcommand)]
        command: BatteryCommand,
    },

    /// Manage device settings
    Settings {
        #[command(subcommand)]
        command: SettingsCommand,
    },

    /// Manage fans (candidate, gated at build time)
    Fan {
        #[command(subcommand)]
        command: FanCommand,
    },

    /// Manage keyboard lighting (candidate, gated at build time)
    Lighting {
        #[command(subcommand)]
        command: LightingCommand,
    },

    /// Manage driver runtime
    Drivers {
        #[command(subcommand)]
        command: DriversCommand,
    },
}

#[derive(Subcommand)]
enum DriversCommand {
    /// Load the driver when absent. Loading may restore saved fan and profile state. Requires AC, supervision and independent fan recovery.
    Init {
        /// Confirm supervision, independent recovery and possible fan changes
        #[arg(long, required = true)]
        confirm_fan_effects: bool,
    },
}

#[derive(Subcommand)]
enum ProfileCommand {
    /// Requires AC, Auto fans and independent fan recovery. Quiet and Eco request Auto before the profile write.
    Set {
        /// Confirm supervision, independent recovery and possible partial fan changes
        #[arg(long, required = true)]
        confirm_fan_effects: bool,
        /// Available values: low-power, quiet, balanced, balanced-performance, performance
        profile: PerformanceProfile,
    },
}

#[derive(Subcommand)]
enum BatteryCommand {
    /// Manage battery limiter
    Limiter {
        #[command(subcommand)]
        command: ToggleCommand,
    },

    /// Start or stop a full calibration cycle (candidate, gated at build time)
    Calibration {
        #[command(subcommand)]
        command: CalibrationCommand,
    },
}

#[derive(Subcommand)]
enum CalibrationCommand {
    /// High impact. Needs AC, idle state and the limiter off.
    Start {
        #[arg(long = "confirm-high-impact")]
        confirm: bool,
    },
    Stop,
}

impl CalibrationCommand {
    fn request(&self) -> Result<CalibrationRequest> {
        match self {
            Self::Start { confirm: true } => Ok(CalibrationRequest::Start),
            Self::Start { confirm: false } => {
                anyhow::bail!("Battery calibration start needs explicit confirmation.")
            }
            Self::Stop => Ok(CalibrationRequest::Stop),
        }
    }
}

#[derive(Clone, Copy, ValueEnum)]
enum ProbeTarget {
    Lid,
    Button,
}

impl From<ProbeTarget> for LightingTarget {
    fn from(target: ProbeTarget) -> Self {
        match target {
            ProbeTarget::Lid => Self::Lid,
            ProbeTarget::Button => Self::Button,
        }
    }
}

#[derive(Subcommand)]
enum SettingsCommand {
    /// Manage boot animation sound
    BootSound {
        #[command(subcommand)]
        command: ToggleCommand,
    },

    /// Manage keyboard backlight timeout
    BacklightTimeout {
        #[command(subcommand)]
        command: ToggleCommand,
    },

    /// Manage LCD override
    LcdOverride {
        #[command(subcommand)]
        command: ToggleCommand,
    },

    /// Manage powered-off USB charging
    UsbCharging {
        #[command(subcommand)]
        command: LevelCommand,
    },
}

#[derive(Subcommand)]
enum ToggleCommand {
    /// Enable feature
    On,

    /// Disable feature
    Off,
}

#[derive(Subcommand)]
enum LevelCommand {
    /// Set the battery threshold: 0, 10, 20 or 30
    Set { level: u8 },
}

#[derive(Subcommand)]
enum FanCommand {
    /// auto, max, or manual with CPU and GPU percentages
    Set {
        mode: String,
        cpu: Option<u8>,
        gpu: Option<u8>,
    },
}

#[derive(Subcommand)]
enum LightingCommand {
    Keyboard {
        color: String,
        brightness: u8,
    },
    Zone {
        zone: u8,
        color: String,
        brightness: u8,
    },
    Effect {
        effect: String,
        color: String,
        brightness: u8,
        speed: u8,
        direction: u8,
    },
    /// Cover logo static color. There is no button write.
    LidStatic {
        color: String,
        brightness: u8,
    },
    /// Explicit capability probe. Selects the target but sends no lighting report.
    Probe {
        #[arg(value_enum)]
        target: ProbeTarget,
    },
}

fn main() -> std::process::ExitCode {
    predator_core::process::finish(dispatch())
}

fn fan_request(command: &FanCommand) -> Result<FanRequest> {
    let FanCommand::Set { mode, cpu, gpu } = command;
    FanRequest::parse(mode, *cpu, *gpu).map_err(anyhow::Error::msg)
}

fn lighting_request(command: &LightingCommand) -> Result<LightingRequest> {
    let parse = |color: &str| RgbColor::from_hex(color).map_err(anyhow::Error::msg);
    Ok(match command {
        LightingCommand::Keyboard { color, brightness } => LightingRequest::Keyboard {
            color: parse(color)?,
            brightness: *brightness,
        },
        LightingCommand::Zone {
            zone,
            color,
            brightness,
        } => LightingRequest::Zone {
            zone: *zone,
            color: parse(color)?,
            brightness: *brightness,
        },
        LightingCommand::Effect {
            effect,
            color,
            brightness,
            speed,
            direction,
        } => LightingRequest::Effect {
            effect: effect.clone(),
            color: parse(color)?,
            brightness: *brightness,
            speed: *speed,
            direction: *direction,
        },
        LightingCommand::LidStatic { color, brightness } => LightingRequest::LidStatic {
            color: parse(color)?,
            brightness: *brightness,
        },
        LightingCommand::Probe { .. } => anyhow::bail!("A probe is not a lighting write."),
    })
}

fn check_toggle(attribute: Attribute, get: fn() -> Result<bool>) -> Result<()> {
    sense::ensure_writable(attribute)?;
    get()?;
    Ok(())
}

fn routine_allowed(command: &Commands) -> bool {
    matches!(
        command,
        Commands::Profile {
            command: ProfileCommand::Set { .. }
        } | Commands::Fan {
            command: FanCommand::Set { .. }
        } | Commands::Settings {
            command: SettingsCommand::BootSound { .. }
                | SettingsCommand::BacklightTimeout { .. }
                | SettingsCommand::LcdOverride { .. }
                | SettingsCommand::UsbCharging { .. }
        } | Commands::Battery {
            command: BatteryCommand::Limiter { .. }
                | BatteryCommand::Calibration {
                    command: CalibrationCommand::Stop
                }
        } | Commands::Lighting {
            command: LightingCommand::Keyboard { .. }
                | LightingCommand::Zone { .. }
                | LightingCommand::Effect { .. }
                | LightingCommand::LidStatic { .. }
        }
    )
}

fn unlocked_local_session(text: &str, uid: u32, id: &str) -> bool {
    let mut fields = std::collections::HashMap::new();
    for line in text.lines() {
        let Some((k, v)) = line.split_once('=') else {
            return false;
        };
        if fields.insert(k, v).is_some() {
            return false;
        }
    }
    uid != 0
        && fields.get("User").and_then(|v| v.parse::<u32>().ok()) == Some(uid)
        && fields.get("Id").copied() == Some(id)
        && [
            ("Active", "yes"),
            ("Remote", "no"),
            ("LockedHint", "no"),
            ("Class", "user"),
            ("Seat", "seat0"),
            ("State", "active"),
            ("Type", "wayland"),
        ]
        .iter()
        .all(|(k, v)| fields.get(k).copied() == Some(*v))
}

fn check_routine_session() -> Result<()> {
    use predator_core::process::{installed, run};
    const LOGINCTL: &str = "/usr/bin/loginctl";
    // pkexec supplies PKEXEC_UID after authorizing the caller. A direct root
    // invocation is already privileged, but is not a routine session client.
    let uid = std::env::var("PKEXEC_UID")?.parse::<u32>()?;
    anyhow::ensure!(
        uid != 0 && installed(LOGINCTL),
        "Routine controls need a local user session."
    );
    let id = run(
        LOGINCTL,
        &[
            "show-user",
            &uid.to_string(),
            "--property=Display",
            "--value",
            "--no-pager",
        ],
        2,
    )?;
    anyhow::ensure!(
        (1..=24).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_alphanumeric()),
        "Routine controls need a local graphical session."
    );
    let status = run(
        LOGINCTL,
        &[
            "show-session",
            &id,
            "--no-pager",
            "--property=Id",
            "--property=User",
            "--property=Active",
            "--property=Remote",
            "--property=LockedHint",
            "--property=Type",
            "--property=Class",
            "--property=Seat",
            "--property=State",
        ],
        2,
    )?;
    anyhow::ensure!(
        unlocked_local_session(&status, uid, &id),
        "Routine controls need an active unlocked local Wayland session."
    );
    Ok(())
}

fn dispatch() -> Result<()> {
    use predator_core::broker::ENTRY;
    let first = std::env::args_os().nth(1);
    if first.as_deref() == Some(std::ffi::OsStr::new(ENTRY)) {
        let gates = session::arguments(std::env::args().skip(1))?;
        return session::serve(&gates);
    }
    let cli = Cli::parse();
    anyhow::ensure!(
        first.as_deref() == Some(std::ffi::OsStr::new(predator_core::process::MARKER)),
        "Invalid authorization entrypoint"
    );
    if cli.routine_once {
        anyhow::ensure!(
            routine_allowed(&cli.command),
            "Operation requires fresh administrator authentication."
        );
        check_routine_session()?;
    }

    use predator_core::{lifecycle, process};
    anyhow::ensure!(cli.contract_v2, "A matching predatorctl is required.");
    // Keep the original standalone identity query available for diagnostics.
    if cli.build_gates.is_some() || !matches!(cli.command, Commands::Compatibility) {
        predator_core::domain::gate::Gates::compiled().check_peer(cli.build_gates.as_deref())?;
    }
    if !matches!(cli.command, Commands::Compatibility) {
        anyhow::ensure!(
            cli.require_hold_status && cli.peer_r7,
            "Updated lifecycle-v2 caller required."
        );
        lifecycle::check_hold()?;
    }
    if matches!(cli.command, Commands::Compatibility) {
        println!("{}", process::CONTRACT);
        return Ok(());
    }
    preflight(&cli.command)?;
    if cli.routine_once {
        check_routine_session()?;
    }
    let mut output = String::new();
    lifecycle::guarded(|| execute(cli.command, &mut output))?;
    print!("{output}");
    Ok(())
}

fn preflight(command: &Commands) -> Result<()> {
    match command {
        Commands::Compatibility => anyhow::bail!("Not a mutation"),
        Commands::Profile {
            command: ProfileCommand::Set { profile, .. },
        } => {
            ensure_driver_runtime_ready(DriverRuntimeFeature::PerformanceProfile)?;
            performance::validate_profile(*profile)?;
        }
        Commands::Battery {
            command: BatteryCommand::Limiter { .. },
        } => {
            predator_core::adapters::battery::ensure_limiter_idle()?;
            check_toggle(Attribute::BatteryLimiter, get_battery_limiter)?;
        }
        Commands::Battery {
            command: BatteryCommand::Calibration { command },
        } => ensure_calibration_ready(command.request()?)?,
        Commands::Settings { command } => match command {
            SettingsCommand::BootSound { .. } => {
                check_toggle(Attribute::BootAnimationSound, get_boot_animation_sound)?
            }
            SettingsCommand::BacklightTimeout { .. } => {
                check_toggle(Attribute::BacklightTimeout, get_backlight_timeout)?
            }
            SettingsCommand::LcdOverride { .. } => {
                check_toggle(Attribute::LcdOverride, get_lcd_override)?
            }
            SettingsCommand::UsbCharging {
                command: LevelCommand::Set { level },
            } => {
                anyhow::ensure!(
                    USB_CHARGING_LEVELS.contains(level),
                    "USB charging level must be 0, 10, 20 or 30."
                );
                sense::ensure_writable(Attribute::UsbCharging)?;
                get_usb_charging()?;
            }
        },
        Commands::Fan { command } => fan::ensure_fan_writable(fan_request(command)?)?,
        Commands::Lighting {
            command: LightingCommand::Probe { target },
        } => lighting::ensure_probe_ready((*target).into())?,
        Commands::Lighting { command } => lighting::ensure_ready(&lighting_request(command)?)?,
        Commands::Drivers { .. } => {
            validate_driver_model()?;
            // Read-only here. The same check repeats inside the guard.
            predator_core::adapters::driver_runtime::ensure_init_preconditions()?;
        }
    }
    Ok(())
}

fn execute(command: Commands, output: &mut String) -> Result<()> {
    match command {
        Commands::Compatibility => unreachable!(),
        Commands::Profile { command } => handle_profile_command(command, output),
        Commands::Battery { command } => handle_battery_command(command, output),
        Commands::Settings { command } => handle_settings_command(command, output),
        Commands::Fan { command } => handle_fan_command(&command, output),
        Commands::Lighting { command } => handle_lighting_command(&command, output),
        Commands::Drivers { command } => handle_drivers_command(command, output),
    }
}

fn handle_fan_command(command: &FanCommand, output: &mut String) -> Result<()> {
    let request = fan_request(command)?;
    fan::set_fan(request)?;
    let pair = request.pair();
    writeln!(
        output,
        "Driver fan setting reads '{}' (CPU {}, GPU {}). Verify cooling independently.",
        pair.mode(),
        pair.cpu,
        pair.gpu
    )?;
    Ok(())
}

fn handle_lighting_command(command: &LightingCommand, output: &mut String) -> Result<()> {
    if let LightingCommand::Probe { target } = command {
        lighting::probe((*target).into())?;
        writeln!(output, "{PROBED}")?;
        return Ok(());
    }
    lighting::apply(&lighting_request(command)?)?;
    writeln!(output, "{ACCEPTED}")?;
    Ok(())
}

fn handle_drivers_command(command: DriversCommand, output: &mut String) -> Result<()> {
    match command {
        DriversCommand::Init { .. } => {
            let status = initialize_driver_runtime()?;

            writeln!(output, "Driver runtime initialization finished")?;
            writeln!(
                output,
                "linuwu_sense loaded: {}",
                status.linuwu_sense_loaded
            )?;
            writeln!(
                output,
                "platform_profile module loaded: {}",
                status.platform_profile_module_loaded
            )?;
            writeln!(
                output,
                "platform_profile available: {}",
                status.platform_profile_available
            )?;
            writeln!(
                output,
                "platform_profile choices available: {}",
                status.platform_profile_choices_available
            )?;
            writeln!(
                output,
                "platform_profile usable: {}",
                status.platform_profile_usable
            )?;
            writeln!(
                output,
                "nitro_sense available: {}",
                status.nitro_sense_available
            )?;
            writeln!(
                output,
                "predator_sense available: {}",
                status.predator_sense_available
            )?;
            writeln!(
                output,
                "DAMX daemon active: {}",
                activity_label(status.damx_daemon_active)
            )?;
        }
    }

    Ok(())
}

fn handle_profile_command(command: ProfileCommand, output: &mut String) -> Result<()> {
    match command {
        ProfileCommand::Set { profile, .. } => {
            set_profile(profile)?;

            writeln!(output,
                "Performance profile changed to '{}' ({}). Fan cache reads Auto. Verify cooling independently.",
                profile.as_str(),
                profile.friendly_name()
            )?;
        }
    }

    Ok(())
}

fn set_toggle(
    command: ToggleCommand,
    label: &str,
    set: fn(bool) -> Result<()>,
    output: &mut String,
) -> Result<()> {
    let enabled = matches!(command, ToggleCommand::On);
    set(enabled)?;
    writeln!(
        output,
        "Driver reports {label} {}. Physical effect unverified.",
        if enabled { "enabled" } else { "disabled" }
    )?;
    Ok(())
}

fn handle_battery_command(command: BatteryCommand, output: &mut String) -> Result<()> {
    match command {
        BatteryCommand::Limiter { command } => {
            set_toggle(command, "Battery limiter", set_battery_limiter, output)
        }
        BatteryCommand::Calibration { command } => {
            let request = command.request()?;
            set_battery_calibration(request)?;
            writeln!(
                output,
                "{}",
                match request {
                    CalibrationRequest::Start => CALIBRATION_STARTED,
                    CalibrationRequest::Stop => CALIBRATION_STOPPED,
                }
            )?;
            Ok(())
        }
    }
}

fn handle_settings_command(command: SettingsCommand, output: &mut String) -> Result<()> {
    match command {
        SettingsCommand::BootSound { command } => set_toggle(
            command,
            "Boot animation sound",
            set_boot_animation_sound,
            output,
        ),
        SettingsCommand::BacklightTimeout { command } => {
            set_toggle(command, "Backlight timeout", set_backlight_timeout, output)
        }
        SettingsCommand::LcdOverride { command } => {
            set_toggle(command, "LCD override", set_lcd_override, output)
        }
        SettingsCommand::UsbCharging {
            command: LevelCommand::Set { level },
        } => {
            set_usb_charging(level)?;
            writeln!(
                output,
                "Driver reports USB charging threshold {level}. Physical effect unverified."
            )?;
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(args: &str) -> Result<Cli, clap::Error> {
        Cli::try_parse_from(std::iter::once("helper").chain(args.split_whitespace()))
    }

    #[test]
    fn routine_scope_excludes_critical_and_future_commands() {
        for args in [
            "profile set quiet --confirm-fan-effects",
            "fan set auto",
            "fan set manual 60 70",
            "lighting keyboard 00ff00 50",
            "lighting zone 1 00ff00 50",
            "lighting effect wave 00ff00 50 5 1",
            "lighting lid-static 00ff00 50",
            "battery limiter on",
            "battery calibration stop",
            "settings boot-sound off",
            "settings usb-charging set 20",
        ] {
            let cli = parse(&format!("--routine-once --contract-v2 {args}")).unwrap();
            assert!(cli.routine_once && routine_allowed(&cli.command), "{args}");
        }
        for args in [
            "compatibility",
            "drivers init --confirm-fan-effects",
            "battery calibration start --confirm-high-impact",
            "lighting probe lid",
            "lighting probe button",
        ] {
            let cli = parse(&format!("--routine-once --contract-v2 {args}")).unwrap();
            assert!(!routine_allowed(&cli.command), "{args}");
        }
    }

    #[test]
    fn session_requires_exact_active_unlocked_local_user() {
        let ok = "Id=2\nUser=1000\nActive=yes\nRemote=no\nLockedHint=no\nClass=user\nSeat=seat0\nState=active\nType=wayland";
        assert!(unlocked_local_session(ok, 1000, "2"));
        for (a, b) in [
            ("Active=yes", "Active=no"),
            ("Remote=no", "Remote=yes"),
            ("LockedHint=no", "LockedHint=yes"),
            ("User=1000", "User=1001"),
            ("Seat=seat0", "Seat=seat1"),
            ("Type=wayland", "Type=x11"),
        ] {
            assert!(!unlocked_local_session(&ok.replace(a, b), 1000, "2"));
        }
        assert!(!unlocked_local_session(ok, 1000, "3"));
        assert!(!unlocked_local_session(
            &format!("{ok}\nActive=yes"),
            1000,
            "2"
        ));
    }

    #[test]
    fn only_fixed_commands_parse() {
        for args in [
            "profile set custom",
            "settings boot-sound 1",
            "drivers reload",
            "rgb set lid",
            "battery limiter on extra",
            "fan pwm 1",
            "fan set manual 60 60 60",
            "lighting raw a4",
            "lighting zone 1 ffffff 50 0f",
            "settings battery-calibration on",
            "lighting probe keyboard",
            "lighting probe 0x83",
            "lighting probe lid extra",
            "lighting button-static ffffff 50",
            "lighting lid-effect wave 00ff00 50 5 1",
            "lighting lid-static 00ff00",
            "battery calibration start --force",
            "battery calibration on",
            "battery calibration stop now",
        ] {
            assert!(parse(args).is_err(), "{args}");
        }
        assert!(parse("--contract-v2 drivers init").is_err());
        assert!(parse("--contract-v2 drivers init --confirm-fan-effects").is_ok());
        assert!(parse("--contract-v2 drivers init --confirm-fan-effects extra").is_err());
        assert!(parse("--contract-v2 profile set quiet").is_err());
        assert!(parse("--contract-v2 profile set quiet --confirm-fan-effects").is_ok());
        assert!(parse("--contract-v2 profile set custom --confirm-fan-effects").is_err());
        assert!(parse("--contract-v2 fan set manual 60 70").is_ok());
        assert!(parse("--contract-v2 lighting effect wave 00ff00 50 5 1").is_ok());
        assert!(parse("--contract-v2 lighting lid-static 00ff00 50").is_ok());
        assert!(parse("--contract-v2 lighting lid-effect neon 00ff00 50 5").is_err());
        assert!(parse("--contract-v2 lighting probe button").is_ok());
        assert!(parse("--contract-v2 battery calibration stop").is_ok());
    }

    #[test]
    fn calibration_start_needs_the_flag_and_probe_is_not_a_write() {
        let Ok(Cli {
            command:
                Commands::Battery {
                    command: BatteryCommand::Calibration { command },
                },
            ..
        }) = parse("--contract-v2 battery calibration start")
        else {
            panic!("expected calibration start");
        };
        assert!(command.request().is_err());
        let Ok(Cli {
            command:
                Commands::Battery {
                    command: BatteryCommand::Calibration { command },
                },
            ..
        }) = parse("--contract-v2 battery calibration start --confirm-high-impact")
        else {
            panic!("expected confirmed calibration start");
        };
        assert_eq!(command.request().unwrap(), CalibrationRequest::Start);
        assert!(lighting_request(&LightingCommand::Probe {
            target: ProbeTarget::Lid
        })
        .is_err());
    }
}
