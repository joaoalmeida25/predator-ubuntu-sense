use super::{
    command_runner::{blocking, blocking_mutation, run_predatorctl},
    control::Change,
};
use predator_core::domain::{control::PerformanceProfileDto, performance::PerformanceProfile};

#[tauri::command]
pub async fn get_current_performance_profile() -> Result<String, String> {
    blocking(|| run_predatorctl(&["profile", "get"])).await
}

#[tauri::command]
pub async fn list_performance_profiles() -> Result<Vec<PerformanceProfileDto>, String> {
    blocking(|| {
        let current = run_predatorctl(&["profile", "get"])?;
        let output = run_predatorctl(&["profile", "list"])?;
        Ok(output
            .split_whitespace()
            .filter_map(|word| word.parse::<PerformanceProfile>().ok())
            .map(|p| PerformanceProfileDto {
                is_current: p.as_str() == current,
                id: p.to_string(),
                label: p.friendly_name().into(),
            })
            .collect())
    })
    .await
}

pub(super) fn confirm(profile: &str, confirmed: Option<&str>) -> Result<(), String> {
    profile.parse::<PerformanceProfile>()?;
    if confirmed != Some(profile) {
        return Err(
            "Confirm this profile, possible Auto fan changes and independent recovery.".into(),
        );
    }
    Ok(())
}

#[tauri::command]
pub async fn set_performance_profile(
    profile: String,
    confirmed_profile: Option<String>,
) -> Result<String, String> {
    confirm(&profile, confirmed_profile.as_deref())?;
    blocking_mutation(move || Change::Profile(&profile).execute().map(|r| r.message)).await
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn confirmation_is_bound_to_the_requested_choice() {
        assert!(confirm("quiet", None).is_err());
        assert!(confirm("low-power", Some("quiet")).is_err());
        assert!(confirm("custom", Some("custom")).is_err());
        assert!(confirm("quiet", Some("quiet")).is_ok());
    }
}
