mod helper;
mod session;

use anyhow::Result;
use clap::{Parser, Subcommand};
use helper::run_privileged_helper;
use predator_core::{
    adapters::{
        battery::{ensure_calibration_ready, get_battery_calibration, get_battery_limiter},
        device_settings::{
            get_backlight_timeout, get_boot_animation_sound, get_lcd_override, get_usb_charging,
        },
        diagnostics::get_diagnostics_report,
        driver_runtime::{
            activity_label, ensure_driver_runtime_ready, get_driver_runtime_status,
            DriverRuntimeFeature,
        },
        fan, gpu_mux, hotkey, lighting,
        performance::{get_current_profile, list_available_profiles, validate_profile},
        recovery,
        rgb::get_rgb_state,
        sense::{self, Attribute},
        snapshot,
    },
    domain::{
        battery::CalibrationRequest,
        control::USB_CHARGING_LEVELS,
        display::MUX_UNSUPPORTED,
        fan::FanRequest,
        hotkey::PREDATOR_SENSE_KEY_GAP,
        lighting::{LightingRequest, LightingTarget, BUTTON_BLOCKED},
        performance::PerformanceProfile,
        rgb::{RgbColor, RgbDevice},
    },
};

#[derive(Parser)]
#[command(name = "predatorctl")]
#[command(about = "Unofficial CLI for controlling Acer Predator laptops on Linux")]
struct Cli {
    // Older binaries reject this flag before dispatching a write.
    #[arg(long = "contract-v2", hide = true)]
    contract_v2: bool,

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
    DesktopSession,

    /// Read one control snapshot as JSON
    Snapshot,

    /// Read or request the driver fan setting
    Fan {
        #[command(subcommand)]
        command: FanCommand,
    },

    /// Show system and driver diagnostics
    Status,

    /// Manage performance profiles
    Profile {
        #[command(subcommand)]
        command: ProfileCommand,
    },

    /// Manage RGB lighting
    Rgb {
        #[command(subcommand)]
        command: RgbCommand,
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

    /// Manage Linux driver runtime
    Drivers {
        #[command(subcommand)]
        command: DriversCommand,
    },

    /// Read-only recovery guidance for an unresolved hardware operation
    Recovery {
        #[command(subcommand)]
        command: RecoveryCommand,
    },

    /// Mode key metadata or an explicit bounded observation
    Hotkey {
        #[command(subcommand)]
        command: HotkeyCommand,
    },

    /// Read-only internal panel route. There is no GPU MUX control
    Display {
        #[command(subcommand)]
        command: StatusCommand,
    },
}

#[derive(Subcommand)]
enum RecoveryCommand {
    /// Print the recovery plan as JSON
    Plan,
}

#[derive(Subcommand)]
enum HotkeyCommand {
    Status,
    /// Observe one exact mode key report for up to three seconds. Never writes.
    Observe,
}

#[derive(Subcommand)]
enum StatusCommand {
    Status,
}

#[derive(Subcommand)]
enum FanCommand {
    /// Show the driver-reported CPU,GPU setting
    Get,

    /// auto, max, or manual with CPU and GPU percentages
    Set {
        mode: String,
        cpu: Option<u8>,
        gpu: Option<u8>,
    },
}

#[derive(Subcommand)]
enum DriversCommand {
    /// Show driver runtime status
    Status,

    /// Load the driver when absent. Loading may restore saved fan and profile state. Requires AC, supervision and independent fan recovery.
    Init {
        /// Confirm supervision, independent recovery and possible fan changes
        #[arg(long, required = true)]
        confirm_fan_effects: bool,
    },
}

#[derive(Subcommand)]
enum ProfileCommand {
    /// Show current performance profile
    Get,

    /// List available performance profiles
    List,

    /// Requires AC, Auto fans and independent fan recovery. Quiet and Eco request Auto before the profile write.
    Set {
        /// Confirm supervision, independent recovery and possible partial fan changes
        #[arg(long, required = true)]
        confirm_fan_effects: bool,
        /// Available values: low-power, quiet, balanced, balanced-performance, performance
        profile: String,
    },
}

#[derive(Subcommand)]
enum RgbCommand {
    /// Show current legacy RGB daemon state
    Get,

    /// Set a static color on the whole keyboard or the cover logo
    Set {
        /// keyboard or lid. The lighting button is probe-only.
        device: String,

        /// Hex color, for example: #500082
        #[arg(long)]
        color: String,

        /// Brightness from 0 to 100
        #[arg(long, default_value_t = 80)]
        brightness: u8,
    },

    /// Static color for one keyboard zone
    Zone {
        #[command(subcommand)]
        command: ZoneCommand,
    },

    /// Keyboard effect
    Effect {
        #[command(subcommand)]
        command: EffectCommand,
    },

    /// Cover logo and lighting button (candidate, gated at build time)
    Target {
        #[command(subcommand)]
        command: TargetCommand,
    },
}

#[derive(Subcommand)]
enum TargetCommand {
    /// Explicit capability probe of lid or button. Authenticated like a write
    Probe { target: String },
}

#[derive(Subcommand)]
enum ZoneCommand {
    Set {
        /// Zone 1 to 4
        zone: u8,

        #[arg(long)]
        color: String,

        #[arg(long, default_value_t = 80)]
        brightness: u8,
    },
}

#[derive(Subcommand)]
enum EffectCommand {
    Set {
        /// breathing, neon, wave, zoom, meteor or twinkling
        effect: String,

        #[arg(long)]
        color: String,

        #[arg(long, default_value_t = 80)]
        brightness: u8,

        /// 1 to 9
        #[arg(long, default_value_t = 5)]
        speed: u8,

        /// 1 or 2 for wave, 0 otherwise
        #[arg(long, default_value_t = 0)]
        direction: u8,
    },
}

#[derive(Subcommand)]
enum BatteryCommand {
    /// Manage battery limiter
    Limiter {
        #[command(subcommand)]
        command: ToggleCommand,
    },

    /// Full battery calibration cycle (candidate, gated at build time)
    Calibration {
        #[command(subcommand)]
        command: CalibrationCommand,
    },
}

#[derive(Subcommand)]
enum CalibrationCommand {
    /// Show whether calibration reads as running
    Get,

    /// High impact. Needs AC for the whole cycle and the limiter off
    Start {
        /// Required acknowledgment of the long charge cycle
        #[arg(long)]
        confirm: bool,
    },

    /// Stop a running calibration
    Stop,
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
    /// Show current value
    Get,

    /// Enable feature
    On,

    /// Disable feature
    Off,
}

#[derive(Subcommand)]
enum LevelCommand {
    /// Show current threshold
    Get,

    /// Set the battery threshold: 0, 10, 20 or 30
    Set { level: u8 },
}

fn main() -> std::process::ExitCode {
    predator_core::process::finish(dispatch())
}

fn dispatch() -> Result<()> {
    let cli = Cli::parse();
    if cli.contract_v2 {
        anyhow::ensure!(cli.peer_r7, "Matching desktop peer required.");
        predator_core::domain::gate::Gates::compiled().check_peer(cli.build_gates.as_deref())?;
    }

    match cli.command {
        Commands::DesktopSession => {
            anyhow::ensure!(
                cli.contract_v2 && cli.require_hold_status,
                "Matching desktop required"
            );
            return session::launch(cli.build_gates.as_deref().unwrap_or_default());
        }
        Commands::Snapshot => {
            let (status, error) = helper::preflight();
            println!(
                "{}",
                serde_json::to_string(&snapshot::collect(status, error))?
            );
        }
        Commands::Fan { command } => handle_fan_command(command, cli.contract_v2)?,
        Commands::Status => {
            print_status()?;
        }

        Commands::Profile { command } => handle_profile_command(command, cli.contract_v2)?,

        Commands::Rgb { command } => handle_rgb_command(command, cli.contract_v2)?,

        Commands::Battery { command } => handle_battery_command(command, cli.contract_v2)?,

        Commands::Settings { command } => handle_settings_command(command, cli.contract_v2)?,

        Commands::Drivers { command } => handle_drivers_command(command, cli.contract_v2)?,

        Commands::Recovery {
            command: RecoveryCommand::Plan,
        } => println!(
            "{}",
            serde_json::to_string(&recovery::collect(helper::preflight().0))?
        ),

        Commands::Hotkey {
            command: HotkeyCommand::Observe,
        } => {
            use std::time::{Duration, Instant};
            let mut reader = hotkey::ModeKeyReader::open()?;
            let deadline = Instant::now() + Duration::from_secs(3);
            let mut observed = false;
            while Instant::now() < deadline {
                if reader.poll()?.is_some() {
                    observed = Instant::now() < deadline;
                    break;
                }
                std::thread::sleep(
                    deadline
                        .saturating_duration_since(Instant::now())
                        .min(Duration::from_millis(50)),
                );
            }
            println!("{observed}");
        }
        Commands::Hotkey {
            command: HotkeyCommand::Status,
        } => {
            match hotkey::discover() {
                Ok(device) => println!(
                    "Acer EC HID 1025:174B: {} on bus {}",
                    device.node, device.bus
                ),
                Err(error) => println!("Acer EC HID 1025:174B: not available ({error})"),
            }
            println!("WMI hotkeys: {}", hotkey::wmi_hotkeys_present());
            println!("{PREDATOR_SENSE_KEY_GAP}");
        }

        Commands::Display {
            command: StatusCommand::Status,
        } => {
            println!(
                "Internal panel GPU: {}",
                gpu_mux::internal_panel_route().map_or("unknown", |r| r.as_str())
            );
            println!("{MUX_UNSUPPORTED}");
        }
    }

    Ok(())
}

fn handle_fan_command(command: FanCommand, relay: bool) -> Result<()> {
    match command {
        FanCommand::Get => {
            let pair = fan::get_fan_speed()?;
            println!("{},{}", pair.cpu, pair.gpu);
        }
        FanCommand::Set { mode, cpu, gpu } => {
            let request = FanRequest::parse(&mode, cpu, gpu).map_err(anyhow::Error::msg)?;
            fan::ensure_fan_writable(request)?;
            let pair = request.pair();
            let (cpu, gpu) = (pair.cpu.to_string(), pair.gpu.to_string());
            let mut args = vec!["fan", "set", mode.as_str()];
            if let FanRequest::Manual(_) = request {
                args.extend([cpu.as_str(), gpu.as_str()]);
            }
            run_privileged_helper(&args, relay)?;
        }
    }
    Ok(())
}

fn handle_drivers_command(command: DriversCommand, relay: bool) -> Result<()> {
    match command {
        DriversCommand::Status => {
            let status = get_driver_runtime_status();

            println!("Predator Ubuntu Sense - Driver Runtime");
            println!("--------------------------------------");
            println!("linuwu_sense loaded: {}", status.linuwu_sense_loaded);
            println!(
                "platform_profile module loaded: {}",
                status.platform_profile_module_loaded
            );
            println!(
                "platform_profile available: {}",
                status.platform_profile_available
            );
            println!(
                "platform_profile choices available: {}",
                status.platform_profile_choices_available
            );
            println!(
                "platform_profile usable: {}",
                status.platform_profile_usable
            );
            println!("nitro_sense available: {}", status.nitro_sense_available);
            println!(
                "predator_sense available: {}",
                status.predator_sense_available
            );
            println!(
                "DAMX daemon active: {}",
                activity_label(status.damx_daemon_active)
            );
        }

        DriversCommand::Init { .. } => {
            run_privileged_helper(&["drivers", "init", "--confirm-fan-effects"], relay)?;
        }
    }

    Ok(())
}

fn handle_profile_command(command: ProfileCommand, relay: bool) -> Result<()> {
    match command {
        ProfileCommand::Get => {
            let profile = get_current_profile()?;
            println!("{}", profile.as_str());
        }

        ProfileCommand::List => {
            let profiles = list_available_profiles()?;

            for profile in profiles {
                println!("{} ({})", profile.as_str(), profile.friendly_name());
            }
        }

        ProfileCommand::Set { profile, .. } => {
            let profile = profile
                .parse::<PerformanceProfile>()
                .map_err(anyhow::Error::msg)?;

            ensure_driver_runtime_ready(DriverRuntimeFeature::PerformanceProfile)?;
            validate_profile(profile)?;
            run_privileged_helper(
                &["profile", "set", profile.as_str(), "--confirm-fan-effects"],
                relay,
            )?;
        }
    }

    Ok(())
}

fn color(value: &str) -> Result<RgbColor> {
    RgbColor::from_hex(value).map_err(anyhow::Error::msg)
}

fn send_lighting(request: LightingRequest, relay: bool) -> Result<()> {
    lighting::ensure_ready(&request)?;
    let hex = |c: RgbColor| format!("{:02X}{:02X}{:02X}", c.r, c.g, c.b);
    let args = match request {
        LightingRequest::Keyboard { color, brightness } => {
            vec!["keyboard".into(), hex(color), brightness.to_string()]
        }
        LightingRequest::Zone {
            zone,
            color,
            brightness,
        } => vec![
            "zone".into(),
            zone.to_string(),
            hex(color),
            brightness.to_string(),
        ],
        LightingRequest::Effect {
            effect,
            color,
            brightness,
            speed,
            direction,
        } => vec![
            "effect".into(),
            effect,
            hex(color),
            brightness.to_string(),
            speed.to_string(),
            direction.to_string(),
        ],
        LightingRequest::LidStatic { color, brightness } => {
            vec!["lid-static".into(), hex(color), brightness.to_string()]
        }
    };
    let argv: Vec<&str> = std::iter::once("lighting")
        .chain(args.iter().map(String::as_str))
        .collect();
    run_privileged_helper(&argv, relay)
}

fn handle_rgb_command(command: RgbCommand, relay: bool) -> Result<()> {
    let request = match command {
        RgbCommand::Get => {
            println!("{}", get_rgb_state()?);
            return Ok(());
        }
        RgbCommand::Set {
            device,
            color: value,
            brightness,
        } => match device.parse::<RgbDevice>().map_err(anyhow::Error::msg)? {
            RgbDevice::Keyboard => LightingRequest::Keyboard {
                color: color(&value)?,
                brightness,
            },
            RgbDevice::Lid => LightingRequest::LidStatic {
                color: color(&value)?,
                brightness,
            },
            RgbDevice::Button => anyhow::bail!(BUTTON_BLOCKED),
        },
        RgbCommand::Target {
            command: TargetCommand::Probe { target },
        } => {
            let target = LightingTarget::parse(&target).map_err(anyhow::Error::msg)?;
            lighting::ensure_probe_ready(target)?;
            return run_privileged_helper(&["lighting", "probe", target.as_str()], relay);
        }
        RgbCommand::Zone {
            command:
                ZoneCommand::Set {
                    zone,
                    color: value,
                    brightness,
                },
        } => LightingRequest::Zone {
            zone,
            color: color(&value)?,
            brightness,
        },
        RgbCommand::Effect {
            command:
                EffectCommand::Set {
                    effect,
                    color: value,
                    brightness,
                    speed,
                    direction,
                },
        } => LightingRequest::Effect {
            effect,
            color: color(&value)?,
            brightness,
            speed,
            direction,
        },
    };
    send_lighting(request, relay)
}

fn toggle(
    relay: bool,
    args: &[&str],
    attribute: Attribute,
    get: fn() -> Result<bool>,
) -> Result<()> {
    sense::ensure_writable(attribute)?;
    get()?;
    run_privileged_helper(args, relay)
}

fn handle_battery_command(command: BatteryCommand, relay: bool) -> Result<()> {
    match command {
        BatteryCommand::Limiter { command } => match command {
            ToggleCommand::Get => {
                let enabled = get_battery_limiter()?;
                println!("{}", format_enabled(enabled));
            }

            ToggleCommand::On => {
                predator_core::adapters::battery::ensure_limiter_idle()?;
                toggle(
                    relay,
                    &["battery", "limiter", "on"],
                    Attribute::BatteryLimiter,
                    get_battery_limiter,
                )?;
            }

            ToggleCommand::Off => {
                predator_core::adapters::battery::ensure_limiter_idle()?;
                toggle(
                    relay,
                    &["battery", "limiter", "off"],
                    Attribute::BatteryLimiter,
                    get_battery_limiter,
                )?;
            }
        },
        BatteryCommand::Calibration { command } => match command {
            CalibrationCommand::Get => {
                println!("{}", format_enabled(get_battery_calibration()?));
            }
            CalibrationCommand::Start { confirm } => {
                anyhow::ensure!(
                    confirm,
                    "Battery calibration runs a full charge cycle and needs AC throughout. Repeat with --confirm."
                );
                ensure_calibration_ready(CalibrationRequest::Start)?;
                run_privileged_helper(
                    &["battery", "calibration", "start", "--confirm-high-impact"],
                    relay,
                )?;
            }
            CalibrationCommand::Stop => {
                ensure_calibration_ready(CalibrationRequest::Stop)?;
                run_privileged_helper(&["battery", "calibration", "stop"], relay)?;
            }
        },
    }

    Ok(())
}

fn handle_toggle_setting(
    command: ToggleCommand,
    relay: bool,
    name: &str,
    attribute: Attribute,
    get: fn() -> Result<bool>,
) -> Result<()> {
    let value = match command {
        ToggleCommand::Get => {
            println!("{}", format_enabled(get()?));
            return Ok(());
        }
        ToggleCommand::On => "on",
        ToggleCommand::Off => "off",
    };
    toggle(relay, &["settings", name, value], attribute, get)
}

fn handle_settings_command(command: SettingsCommand, relay: bool) -> Result<()> {
    match command {
        SettingsCommand::BootSound { command } => handle_toggle_setting(
            command,
            relay,
            "boot-sound",
            Attribute::BootAnimationSound,
            get_boot_animation_sound,
        ),
        SettingsCommand::BacklightTimeout { command } => handle_toggle_setting(
            command,
            relay,
            "backlight-timeout",
            Attribute::BacklightTimeout,
            get_backlight_timeout,
        ),
        SettingsCommand::LcdOverride { command } => handle_toggle_setting(
            command,
            relay,
            "lcd-override",
            Attribute::LcdOverride,
            get_lcd_override,
        ),
        SettingsCommand::UsbCharging { command } => match command {
            LevelCommand::Get => {
                println!("{}", get_usb_charging()?);
                Ok(())
            }
            LevelCommand::Set { level } => {
                anyhow::ensure!(
                    USB_CHARGING_LEVELS.contains(&level),
                    "USB charging level must be 0, 10, 20 or 30."
                );
                sense::ensure_writable(Attribute::UsbCharging)?;
                get_usb_charging()?;
                run_privileged_helper(
                    &["settings", "usb-charging", "set", &level.to_string()],
                    relay,
                )
            }
        },
    }
}

fn print_status() -> Result<()> {
    let report = get_diagnostics_report()?;

    println!("Predator Ubuntu Sense - Diagnostics");
    println!("------------------------------------");
    println!(
        "Model: {}",
        report.model.unwrap_or_else(|| "unknown".into())
    );
    println!(
        "BIOS: {}",
        report.bios_version.unwrap_or_else(|| "unknown".into())
    );
    println!(
        "Kernel: {}",
        report.kernel.unwrap_or_else(|| "unknown".into())
    );

    println!();
    println!("Drivers / Services");
    println!("linuwu_sense loaded: {}", report.linuwu_sense_loaded);
    println!("acer-rgb available: {}", report.acer_rgb_available);
    println!(
        "/dev/acer-rgb available: {}",
        report.acer_rgb_device_available
    );
    println!(
        "acer-rgbd active: {}",
        activity_label(report.acer_rgbd_active)
    );
    println!(
        "DAMX daemon active: {}",
        activity_label(report.damx_daemon_active)
    );

    println!();
    println!("Performance");
    println!(
        "Current profile: {}",
        report.current_profile.unwrap_or_else(|| "unknown".into())
    );
    println!(
        "Available profiles: {}",
        report
            .available_profiles
            .unwrap_or_else(|| "unknown".into())
    );

    println!();
    println!("Battery / Settings");
    println!(
        "Battery limiter: {}",
        format_optional_enabled(report.battery_limiter)
    );
    println!(
        "Boot animation sound: {}",
        format_optional_enabled(report.boot_animation_sound)
    );
    println!(
        "Backlight timeout: {}",
        format_optional_enabled(report.backlight_timeout)
    );

    println!();
    println!("RGB state:");
    match report.rgb_state {
        Some(state) => println!("{state}"),
        None => println!("unknown"),
    }

    Ok(())
}

fn format_enabled(enabled: bool) -> &'static str {
    if enabled {
        "on"
    } else {
        "off"
    }
}

fn format_optional_enabled(value: Option<bool>) -> &'static str {
    match value {
        Some(true) => "on",
        Some(false) => "off",
        None => "unknown",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn profile_requires_explicit_fan_confirmation() {
        let args = ["predatorctl", "profile", "set", "quiet"];
        assert!(Cli::try_parse_from(args).is_err());
        assert!(Cli::try_parse_from(args.into_iter().chain(["--confirm-fan-effects"])).is_ok());
    }

    #[test]
    fn driver_init_requires_explicit_fan_confirmation() {
        let args = ["predatorctl", "drivers", "init"];
        assert!(Cli::try_parse_from(args).is_err());
        assert!(Cli::try_parse_from(args.into_iter().chain(["--confirm-fan-effects"])).is_ok());
        assert!(Cli::try_parse_from(["predatorctl", "drivers", "status"]).is_ok());
    }
}
