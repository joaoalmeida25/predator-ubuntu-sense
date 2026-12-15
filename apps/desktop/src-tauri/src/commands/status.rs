use super::command_runner::{blocking, held, run_predatorctl};
use predator_core::domain::{
    gate::{Gates, GATED},
    recovery::{self, RecoveryPlan},
};

#[tauri::command]
pub async fn get_recovery_plan() -> Result<RecoveryPlan, String> {
    blocking(|| {
        let json = run_predatorctl(&["recovery", "plan"])?;
        let plan: RecoveryPlan = serde_json::from_str(&json).map_err(|e| e.to_string())?;
        Ok(recovery::plan(
            plan.hold_status.reconcile(held() || plan.hold),
            plan.fan_speed,
            plan.calibration_running,
        ))
    })
    .await
}

#[tauri::command]
pub async fn get_hotkey_status() -> Result<String, String> {
    blocking(|| run_predatorctl(&["hotkey", "status"])).await
}

#[tauri::command]
pub async fn get_display_status() -> Result<String, String> {
    blocking(|| run_predatorctl(&["display", "status"])).await
}

#[tauri::command]
pub async fn observe_mode_key() -> Result<bool, String> {
    if !Gates::compiled().hotkeys {
        return Err(GATED.into());
    }
    blocking(|| match run_predatorctl(&["hotkey", "observe"])?.as_str() {
        "true" => Ok(true),
        "false" => Ok(false),
        _ => Err("Invalid mode key observation.".into()),
    })
    .await
}

#[tauri::command]
pub async fn get_system_status() -> Result<String, String> {
    blocking(|| run_predatorctl(&["status"])).await
}

#[tauri::command]
pub async fn get_driver_status() -> Result<String, String> {
    blocking(|| run_predatorctl(&["drivers", "status"])).await
}
