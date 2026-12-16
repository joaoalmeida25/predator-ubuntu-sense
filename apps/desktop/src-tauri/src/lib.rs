mod activation;

#[tauri::command]
fn record_validation_event(action: String, phase: String, detail: serde_json::Value) {
    if action.len() <= 128
        && !action.is_empty()
        && action
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_:-.".contains(&b))
        && matches!(
            phase.as_str(),
            "start" | "result" | "error" | "blocked" | "readback"
        )
    {
        predator_core::diagnostics::event("ui", &action, &phase, detail);
    }
}
pub mod commands;

use commands::{
    control::{
        get_control_snapshot, probe_lighting_target, set_backlight_timeout,
        set_battery_calibration, set_battery_limiter, set_boot_sound, set_fan_mode, set_fan_speeds,
        set_lcd_override, set_lighting, set_lighting_effect, set_lighting_zone, set_usb_charging,
    },
    fan_curve::{get_fan_curve, preview_fan_curve, save_fan_curve},
    performance::{
        get_current_performance_profile, list_performance_profiles, set_performance_profile,
    },
    preferences::{get_preferences, save_preferences},
    presets::{apply_preset, delete_preset, list_presets, save_preset},
    session::{get_session_status, save_session_review, set_login_launch},
    status::{
        get_display_status, get_driver_status, get_hotkey_status, get_recovery_plan,
        get_system_status, observe_mode_key,
    },
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // A user may have switched builds without first removing their XDG entry.
    if std::env::args_os()
        .nth(1)
        .is_some_and(|arg| arg == "--session-login")
        && !predator_core::domain::gate::Gates::compiled().session
    {
        return;
    }
    let activation = activation::prepare();
    if matches!(activation, activation::Activation::Exit) {
        return;
    }
    tauri::Builder::default()
        .setup(move |app| {
            commands::broker::setup(app.handle().clone());
            if let activation::Activation::Primary(instance) = activation {
                instance.listen(app.handle().clone());
            }
            Ok(())
        })
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            record_validation_event,
            commands::broker::read_desktop_power,
            commands::broker::authorize_desktop_controls,
            commands::broker::authorize_desktop_controls_at_startup,
            get_session_status,
            set_login_launch,
            save_session_review,
            get_display_status,
            get_hotkey_status,
            observe_mode_key,
            get_recovery_plan,
            probe_lighting_target,
            set_battery_calibration,
            get_system_status,
            get_driver_status,
            get_current_performance_profile,
            list_performance_profiles,
            set_performance_profile,
            get_control_snapshot,
            set_fan_mode,
            set_lighting,
            set_battery_limiter,
            set_boot_sound,
            set_backlight_timeout,
            list_presets,
            save_preset,
            delete_preset,
            apply_preset,
            get_preferences,
            save_preferences,
            set_fan_speeds,
            set_lighting_zone,
            set_lighting_effect,
            set_lcd_override,
            set_usb_charging,
            preview_fan_curve,
            get_fan_curve,
            save_fan_curve
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                commands::broker::close();
                commands::session::close();
            }
        });
}
