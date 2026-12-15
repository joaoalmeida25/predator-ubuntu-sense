use super::storage::{self, Document};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
enum Language {
    #[default]
    #[serde(rename = "system")]
    System,
    #[serde(rename = "pt-BR")]
    Portuguese,
    #[serde(rename = "en-US")]
    English,
    #[serde(rename = "es-ES")]
    Spanish,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Preferences {
    #[serde(default)]
    language: Language,
    poll_interval_seconds: u8,
    start_on_login: bool,
    reapply_on_resume: bool,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            language: Language::System,
            poll_interval_seconds: 5,
            start_on_login: false,
            reapply_on_resume: false,
        }
    }
}
impl Document for Preferences {
    const FILE: &'static str = "preferences.json";
    fn validate(&self) -> Result<(), String> {
        if !(3..=60).contains(&self.poll_interval_seconds) {
            return Err("Polling interval must be 3–60 seconds.".into());
        }
        if self.start_on_login {
            return Err("Start on login is unavailable.".into());
        }
        if self.reapply_on_resume {
            return Err("Automatic reapply on resume is unavailable.".into());
        }
        Ok(())
    }
}

#[tauri::command]
pub fn get_preferences(app: AppHandle) -> Result<Preferences, String> {
    storage::load(&app)
}

#[tauri::command]
pub fn save_preferences(app: AppHandle, preferences: Preferences) -> Result<Preferences, String> {
    preferences.validate()?;
    storage::update(&app, |current: &mut Preferences| {
        *current = preferences;
        Ok(current.clone())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn legacy_and_exact_locales() {
        let mut v = serde_json::json!({"pollIntervalSeconds":7,"startOnLogin":false,"reapplyOnResume":false});
        let old: Preferences = serde_json::from_value(v.clone()).unwrap();
        assert_eq!(old.language, Language::System);
        assert_eq!(old.poll_interval_seconds, 7);
        for code in ["system", "pt-BR", "en-US", "es-ES"] {
            v["language"] = code.into();
            let parsed: Preferences = serde_json::from_value(v.clone()).unwrap();
            assert_eq!(serde_json::to_value(parsed).unwrap(), v);
        }
        for code in ["pt", "en_US", "ES-es", "", "system "] {
            v["language"] = code.into();
            assert!(serde_json::from_value::<Preferences>(v.clone()).is_err());
        }
    }

    #[test]
    fn interval_and_automation_limits() {
        let mut p = Preferences::default();
        assert_eq!(
            serde_json::to_value(&p).unwrap(),
            serde_json::json!({"language":"system","pollIntervalSeconds":5,"startOnLogin":false,"reapplyOnResume":false})
        );
        for interval in [2, 3, 5, 60, 61] {
            p.poll_interval_seconds = interval;
            assert_eq!(p.validate().is_ok(), (3..=60).contains(&interval));
        }
        p.poll_interval_seconds = 3;
        p.start_on_login = true;
        assert!(p.validate().is_err());
        p.start_on_login = false;
        p.reapply_on_resume = true;
        assert!(p.validate().is_err());
    }
}
