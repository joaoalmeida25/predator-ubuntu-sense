use super::{
    battery, device_settings,
    driver_runtime::{self, writable_attribute, DriverRuntimeFeature},
    fan, gpu_mux, hotkey, lighting, performance, rgb,
    sense::{self, Attribute},
    telemetry,
};
use crate::domain::{
    control::*,
    display::MUX_UNSUPPORTED,
    gate::{Gates, GATED},
    hotkey::PREDATOR_SENSE_KEY_GAP,
    lighting::{BUTTON_BLOCKED, KEYBOARD_EFFECTS, KEYBOARD_ZONES},
};

fn control(transport: Option<&str>, ready: bool, readable: bool, path: &str) -> Capability {
    Capability::from_reason(if !ready {
        Some("Required driver interface is unavailable.")
    } else if !readable {
        Some("Cannot read a supported value or choices.")
    } else if !writable_attribute(path) {
        Some("Driver attribute is read-only.")
    } else {
        transport
    })
}

// Interface and gate problems are more specific than transport problems.
fn sense_control(transport: Option<&str>, attribute: Attribute, readable: bool) -> Capability {
    match sense::ensure_writable(attribute) {
        Err(e) => Capability::from_reason(Some(&e.to_string())),
        Ok(()) if !readable => Capability::from_reason(Some("Cannot read a supported value.")),
        Ok(()) => Capability::from_reason(transport),
    }
}

fn lighting_control(transport: Option<&str>, present: bool, targets: bool) -> Capability {
    Capability::from_reason(if !present {
        Some("Expected ENE keyboard controller not confirmed.")
    } else if let Some(reason) = Gates::compiled().lighting_refusal(targets) {
        Some(reason)
    } else {
        transport
    })
}

fn device(id: &str, label: &str, capability: &Capability) -> LightingDevice {
    LightingDevice {
        id: id.into(),
        label: label.into(),
        available: capability.available,
        reason: capability.reason.clone(),
        color: None,
        brightness: None,
    }
}

fn when<T>(available: bool, values: impl FnOnce() -> Vec<T>) -> Vec<T> {
    if available {
        values()
    } else {
        vec![]
    }
}

/// Read-only. Nothing here opens a hidraw device, sends a report, probes a
/// lighting target or writes an attribute.
pub fn collect(
    initial: crate::domain::recovery::HoldStatus,
    helper_error: Option<String>,
) -> ControlSnapshot {
    let gates = Gates::compiled();
    let transport = helper_error.as_deref();
    let driver = driver_runtime::get_driver_runtime_status();
    let keyboard = lighting::discover();
    let keyboard_present = keyboard.is_ok();
    let key_device = hotkey::discover();
    let hold_status = initial;
    let mut runtime = Runtime {
        linuwu_loaded: driver.linuwu_sense_loaded,
        platform_profile_usable: driver.platform_profile_usable,
        platform_profile_available: driver.platform_profile_available,
        nitro_sense_available: driver.nitro_sense_available,
        acer_rgb_available: rgb::executable().is_some(),
        acer_rgb_device_available: rgb::device_available(),
        acer_rgbd_active: driver_runtime::systemd_unit_is_active("acer-rgbd.service"),
        damx_daemon_active: driver.damx_daemon_active,
        predator_sense_available: driver.predator_sense_available,
        ene_rgb_available: super::hid_presence(&keyboard),
        mutation_hold: hold_status.blocked(),
        hold_status,
        hotkey_device_available: super::hid_presence(&key_device),
        wmi_hotkeys_available: hotkey::wmi_hotkeys_present(),
    };
    let current = performance::get_current_profile().ok();
    let profiles: Vec<_> = performance::list_available_profiles()
        .unwrap_or_default()
        .into_iter()
        .map(|p| PerformanceProfileDto {
            id: p.to_string(),
            label: p.friendly_name().into(),
            is_current: Some(p) == current,
        })
        .collect();
    let power = Power {
        battery_limiter: battery::get_battery_limiter().ok(),
        boot_sound: device_settings::get_boot_animation_sound().ok(),
        backlight_timeout: device_settings::get_backlight_timeout().ok(),
        lcd_override: device_settings::get_lcd_override().ok(),
        usb_charging: device_settings::get_usb_charging().ok(),
        battery_calibration: battery::get_battery_calibration().ok(),
    };
    let fan_speed = fan::get_fan_speed().ok();
    let fan_mode_capability = sense_control(transport, Attribute::FanSpeed, fan_speed.is_some());
    let fan_manual = Capability::from_reason(if fan_mode_capability.available {
        (!gates.fan_manual).then_some(GATED)
    } else {
        fan_mode_capability.reason.as_deref()
    });
    let lighting_capability = lighting_control(transport, keyboard_present, false);
    let lid_capability = lighting_control(transport, keyboard_present, true);
    let probe_capability = lighting_control(transport, keyboard_present, true);
    let button = Capability::from_reason(Some(BUTTON_BLOCKED));
    let lighting_state = Lighting {
        devices: if keyboard_present {
            vec![
                device("keyboard", "Keyboard", &lighting_capability),
                device("lid", "Cover logo", &lid_capability),
                device("button", "Lighting button", &button),
            ]
        } else {
            vec![]
        },
        // Never include arbitrary daemon output in a shareable diagnostic report.
        raw_state: None,
        zones: when(lighting_capability.available, || KEYBOARD_ZONES.to_vec()),
        effects: when(lighting_capability.available, || {
            KEYBOARD_EFFECTS.map(str::to_owned).to_vec()
        }),
        lid_effects: vec![],
    };
    let performance_state = Performance {
        current_profile: current.map(|p| p.to_string()),
        profiles,
        fan_mode: fan_speed.map(|pair| pair.mode().to_owned()),
        fan_modes: when(fan_mode_capability.available, || {
            vec!["auto".into(), "max".into()]
        }),
        fan_speed,
    };
    let mode_key = Capability::from_reason(if !gates.hotkeys {
        Some(GATED)
    } else if runtime.hotkey_device_available != Some(true) {
        Some("Unique Acer EC HID 1025:174B identity not verified. See hotkey status.")
    } else if !key_device.as_ref().is_ok_and(hotkey::readable) {
        Some("No existing unprivileged read access to the dedicated mode key device.")
    } else {
        None
    });
    let capabilities = Capabilities {
        performance_profile: control(
            transport,
            driver.is_ready_for(DriverRuntimeFeature::PerformanceProfile),
            current.is_some() && !performance_state.profiles.is_empty(),
            performance::PLATFORM_PROFILE_PATH,
        ),
        fan_mode: fan_mode_capability,
        lighting: lighting_capability,
        battery_limiter: sense_control(
            transport,
            Attribute::BatteryLimiter,
            power.battery_limiter.is_some(),
        ),
        boot_sound: sense_control(
            transport,
            Attribute::BootAnimationSound,
            power.boot_sound.is_some(),
        ),
        backlight_timeout: sense_control(
            transport,
            Attribute::BacklightTimeout,
            power.backlight_timeout.is_some(),
        ),
        fan_manual,
        fan_curve: Capability::from_reason(Some(FAN_CURVE_UNSUPPORTED)),
        fan_curve_preview: Capability::from_reason((!gates.fan_curve).then_some(GATED)),
        lcd_override: sense_control(
            transport,
            Attribute::LcdOverride,
            power.lcd_override.is_some(),
        ),
        usb_charging: sense_control(
            transport,
            Attribute::UsbCharging,
            power.usb_charging.is_some(),
        ),
        lid_lighting: lid_capability,
        lighting_probe: probe_capability,
        battery_calibration: sense_control(
            transport,
            Attribute::BatteryCalibration,
            power.battery_calibration.is_some(),
        ),
        gpu_mux: Capability::from_reason(Some(MUX_UNSUPPORTED)),
        mode_key,
        predator_sense_key: Capability::from_reason(Some(PREDATOR_SENSE_KEY_GAP)),
    };
    let display = Display {
        internal_panel_gpu: gpu_mux::internal_panel_route().map(|r| r.as_str().to_owned()),
    };
    let (system, telemetry) = telemetry::sample();
    let mut diagnostics = vec![
        format!("predatorctl {}", env!("CARGO_PKG_VERSION")),
        crate::domain::fan_curve_runtime::NO_AUTHORIZATION.into(),
        "Button output and all accessory animations are blocked. Lighting has no visual readback."
            .into(),
    ];
    if runtime.predator_sense_available {
        diagnostics.push("POWER_DRIVER_STATE: Values are driver readings. They do not establish a previous write or a physical effect.".into());
        if !gates.settings {
            diagnostics.push(
                "POWER_SETTINGS_GATED: Predator settings writes disabled in this build.".into(),
            );
        }
        if !gates.battery_calibration {
            diagnostics
                .push("POWER_CALIBRATION_GATED: Calibration writes disabled in this build.".into());
        }
        for (missing, code) in [
            (power.battery_limiter.is_none(), "POWER_LIMITER_UNREADABLE"),
            (power.boot_sound.is_none(), "POWER_BOOT_SOUND_UNREADABLE"),
            (
                power.backlight_timeout.is_none(),
                "POWER_TIMEOUT_UNREADABLE",
            ),
            (power.usb_charging.is_none(), "POWER_USB_UNREADABLE"),
            (power.lcd_override.is_none(), "POWER_LCD_UNREADABLE"),
            (
                power.battery_calibration.is_none(),
                "POWER_CALIBRATION_UNREADABLE",
            ),
        ] {
            if missing {
                diagnostics.push(code.into());
            }
        }
    }
    if helper_error.is_some() {
        diagnostics.push(
            "HELPER_PREFLIGHT_FAILED: No authorization or hardware write attempted by snapshot."
                .into(),
        );
    }
    if gates.fan_manual {
        diagnostics.push("FAN_RECOVERY_REQUIRED: Confirm independent restoration of Auto before any manual fan session. A hold also blocks Auto.".into());
    }
    if gates.targets_sendable() {
        diagnostics.push("ENE_TARGET_UNVERIFIED: Metadata cannot confirm lid support. Each static write requires matching target and mode replies.".into());
    }
    diagnostics.extend(helper_error);
    if let Err(error) = keyboard {
        diagnostics.push(format!("ENE 0CF2:5130 metadata: {error}"));
    }
    if let Err(error) = key_device {
        diagnostics.push(format!("EC 1025:174B metadata: {error}"));
    }
    if !driver.platform_profile_usable {
        diagnostics
            .push("Unique Acer profile provider and matching ACPI state not verified.".into());
    }
    diagnostics.extend(sense::resolve().err().map(|e| e.to_string()));
    for (missing, detail) in [
        (!runtime.linuwu_loaded, "linuwu_sense module not detected."),
        (
            !driver.platform_profile_choices_available,
            "Platform profile choices missing.",
        ),
        (
            runtime.damx_daemon_active.is_none(),
            "DAMX service state unknown.",
        ),
        (
            keyboard_present && !gates.ene_validation && gates.lighting,
            crate::domain::gate::ENE_INTERLOCK,
        ),
        (
            !runtime.acer_rgb_available || !runtime.acer_rgb_device_available,
            "Legacy acer-rgb utility or character device missing.",
        ),
        (
            runtime.acer_rgbd_active.is_none(),
            "Legacy RGB service state unknown.",
        ),
        (
            gates.hotkeys,
            PREDATOR_SENSE_KEY_GAP,
        ),
        (
            telemetry.fans.is_empty(),
            "No readable hwmon fan channels found.",
        ),
        (
            telemetry.cpu_temperature_c.is_none(),
            "CPU temperature unavailable.",
        ),
        (
            telemetry.gpu_temperature_c.is_none(),
            "GPU temperature unavailable.",
        ),
        (
            system.storage_physical_total_bytes.is_none(),
            "STORAGE_INVENTORY_UNAVAILABLE: Physical capacity could not be established.",
        ),
        (
            system.storage_total_bytes.is_none(),
            "Root filesystem capacity unavailable.",
        ),
        (
            power.battery_calibration == Some(true) && telemetry.ac_connected != Some(true),
            "Battery calibration reads as running without confirmed AC power. Reconnect AC or stop calibration explicitly.",
        ),
    ] {
        if missing {
            diagnostics.push(detail.into());
        }
    }
    let final_status = crate::lifecycle::hold_status();
    if final_status != initial {
        runtime.hold_status = crate::domain::recovery::HoldStatus::Unknown;
        runtime.mutation_hold = true;
    }
    ControlSnapshot {
        system,
        telemetry,
        runtime,
        capabilities,
        power,
        diagnostics,
        performance: performance_state,
        lighting: lighting_state,
        display,
    }
    .validated_with(gates)
}
