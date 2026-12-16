use super::{
    command_runner::blocking_mutation,
    control::{check_lighting, snapshot, ActionResult, Change},
    storage::{self, Document},
};
use predator_core::domain::{
    control::{validate_fan_argument, USB_CHARGING_LEVELS},
    fan::FanRequest,
    fan_curve::FanCurve,
    lighting::LightingRequest,
    performance::PerformanceProfile,
    rgb::{validate_lighting, RgbColor},
};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use tauri::AppHandle;
use uuid::Uuid;

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PresetRecord<Id> {
    id: Id,
    name: String,
    profile: Option<String>,
    lighting: Vec<Light>,
    battery_limiter: Option<bool>,
    boot_sound: Option<bool>,
    backlight_timeout: Option<bool>,
    fan_mode: Option<String>,
    fan_manual: Option<ManualPair>,
    fan_curve: Option<FanCurve>,
    #[serde(default)]
    zones: Vec<Zone>,
    keyboard_effect: Option<Effect>,
    lcd_override: Option<bool>,
    usb_charging: Option<u8>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct ManualPair {
    cpu: u8,
    gpu: u8,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Zone {
    zone: u8,
    color: String,
    brightness: u8,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Effect {
    effect: String,
    color: String,
    brightness: u8,
    speed: u8,
    direction: u8,
}

pub type PresetInput = PresetRecord<Option<String>>;
pub type Preset = PresetRecord<String>;

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Light {
    device: String,
    color: String,
    brightness: u8,
}

#[derive(Debug, Serialize)]
pub struct PresetApplyResult {
    message: String,
    steps: Vec<Step>,
}

#[derive(Debug, Serialize)]
struct Step {
    feature: String,
    success: bool,
    message: String,
}

fn validate_id(id: &str) -> Result<(), String> {
    if id.len() != 36
        || !Uuid::parse_str(id).is_ok_and(|u| u.get_version_num() == 4 && u.to_string() == id)
    {
        return Err("Invalid preset ID.".into());
    }
    Ok(())
}

impl Preset {
    fn validate(&self) -> Result<(), String> {
        validate_id(&self.id)?;
        if self.name.trim().is_empty()
            || self.name.trim() != self.name
            || self.name.chars().count() > 80
            || self.name.chars().any(char::is_control)
        {
            return Err("Use a preset name of 1–80 printable characters.".into());
        }
        if let Some(p) = &self.profile {
            p.parse::<PerformanceProfile>()?;
        }
        if let Some(mode) = &self.fan_mode {
            validate_fan_argument(mode)?;
        }
        if self.lighting.len() > 3 {
            return Err("Too many lighting devices.".into());
        }
        let mut seen = HashSet::new();
        for light in &self.lighting {
            validate_lighting(&light.device, &light.color, light.brightness)?;
            if !seen.insert(&light.device) {
                return Err("Duplicate lighting device.".into());
            }
        }
        if [
            self.fan_mode.is_some(),
            self.fan_manual.is_some(),
            self.fan_curve.is_some(),
        ]
        .into_iter()
        .filter(|v| *v)
        .count()
            > 1
        {
            return Err("Choose only one fan setting or curve configuration.".into());
        }
        if let Some(pair) = &self.fan_manual {
            FanRequest::manual(pair.cpu, pair.gpu)?;
        }
        if let Some(curve) = &self.fan_curve {
            curve.validate()?;
        }
        if self
            .usb_charging
            .is_some_and(|v| !USB_CHARGING_LEVELS.contains(&v))
        {
            return Err("Invalid USB charging threshold.".into());
        }
        if [
            self.lighting.iter().any(|v| v.device == "keyboard"),
            self.keyboard_effect.is_some(),
            !self.zones.is_empty(),
        ]
        .into_iter()
        .filter(|v| *v)
        .count()
            > 1
        {
            return Err("Choose one of keyboard static, zones or effect.".into());
        }
        let mut zones = HashSet::new();
        for zone in &self.zones {
            if !zones.insert(zone.zone) {
                return Err("Duplicate keyboard zone.".into());
            }
            check_lighting(&LightingRequest::Zone {
                zone: zone.zone,
                color: RgbColor::from_hex(&zone.color)?,
                brightness: zone.brightness,
            })?;
        }
        if let Some(e) = &self.keyboard_effect {
            check_lighting(&LightingRequest::Effect {
                effect: e.effect.clone(),
                color: RgbColor::from_hex(&e.color)?,
                brightness: e.brightness,
                speed: e.speed,
                direction: e.direction,
            })?;
        }
        if self.changes().is_empty() && self.fan_curve.is_none() {
            return Err("A preset needs at least one change.".into());
        }
        Ok(())
    }

    pub(super) fn session_eligible(&self) -> Result<(), String> {
        self.validate()?;
        if self.fan_curve.is_some()
            || !self.changes().iter().all(|change| {
                matches!(
                    change,
                    Change::Profile(_)
                        | Change::BootSound(_)
                        | Change::BacklightTimeout(_)
                        | Change::BatteryLimiter(_)
                )
            })
        {
            return Err(
                "Session review accepts only a profile, limiter, boot sound and backlight timeout."
                    .into(),
            );
        }
        Ok(())
    }

    pub(super) fn supported(
        &self,
        current: &predator_core::domain::control::ControlSnapshot,
    ) -> bool {
        self.changes()
            .iter()
            .all(|change| change.supported(current))
    }

    pub(super) fn name(&self) -> &str {
        &self.name
    }

    pub(super) fn verify(&self, app: &AppHandle) -> Result<(), String> {
        reviewed(storage::load(app)?, &self.id, self).map(|_| ())
    }

    fn changes(&self) -> Vec<Change<'_>> {
        let mut steps = Vec::new();
        if let Some(p) = &self.profile {
            steps.push(Change::Profile(p));
        }
        if let Some(mode) = &self.fan_mode {
            steps.push(Change::Fan(mode));
        }
        for light in &self.lighting {
            steps.push(Change::Lighting(
                &light.device,
                &light.color,
                light.brightness,
            ));
        }
        for z in &self.zones {
            steps.push(Change::LightingZone(z.zone, &z.color, z.brightness));
        }
        if let Some(e) = &self.keyboard_effect {
            steps.push(Change::LightingEffect(
                &e.effect,
                &e.color,
                e.brightness,
                e.speed,
                e.direction,
            ));
        }
        if let Some(v) = self.battery_limiter {
            steps.push(Change::BatteryLimiter(v));
        }
        if let Some(v) = self.boot_sound {
            steps.push(Change::BootSound(v));
        }
        if let Some(v) = self.backlight_timeout {
            steps.push(Change::BacklightTimeout(v));
        }
        if let Some(v) = self.lcd_override {
            steps.push(Change::LcdOverride(v));
        }
        if let Some(v) = self.usb_charging {
            steps.push(Change::UsbCharging(v));
        }
        // Keep a manual pair last so a later failure cannot hold a return to auto.
        if let Some(pair) = &self.fan_manual {
            steps.push(Change::FanManual(pair.cpu, pair.gpu));
        }
        steps
    }

    fn apply<'a>(
        &'a self,
        mut execute: impl FnMut(Change<'a>) -> Result<ActionResult, String>,
    ) -> Result<PresetApplyResult, String> {
        self.validate()?;
        let mut held = false;
        let mut failed = false;
        let mut cancelled = false;
        let mut steps: Vec<_> = self
            .changes()
            .into_iter()
            .map(|change| {
                let feature = change.feature();
                let skip = if held {
                    Some("Previous mutation unresolved.")
                } else if cancelled {
                    Some("Authorization cancelled or denied.")
                } else if failed && matches!(change, Change::FanManual(..) | Change::Fan("max")) {
                    Some("A previous step failed. Review before overriding fan speeds.")
                } else {
                    None
                };
                if let Some(reason) = skip {
                    return Step {
                        feature,
                        success: false,
                        message: format!("SKIPPED: {reason}"),
                    };
                }
                let result = execute(change);
                failed |= result.is_err();
                cancelled = result.as_ref().is_err_and(|e| {
                    e.starts_with(predator_core::process::AUTH_DENIED)
                        || e.starts_with("SESSION_CLOSED:")
                });
                held = result
                    .as_ref()
                    .is_err_and(|e| e.starts_with(predator_core::process::UNCERTAIN));
                Step {
                    feature,
                    success: result.is_ok(),
                    message: result.map(|r| r.message).unwrap_or_else(|e| e),
                }
            })
            .collect();
        if self.fan_curve.is_some() {
            steps.push(Step {
                feature: "fanCurve".into(),
                success: false,
                message:
                    "SKIPPED: Curve stored with this preset for reference only. No fan runtime."
                        .into(),
            });
        }
        let count = steps.iter().filter(|s| s.success).count();
        Ok(PresetApplyResult {
            message: if held {
                format!("MUTATION_UNCERTAIN: Confirmed {count} of {} changes. Stop and request administrator review.", steps.len())
            } else {
                format!("Applied {count} of {} changes.", steps.len())
            },
            steps,
        })
    }
}

impl Document for Vec<Preset> {
    const FILE: &'static str = "presets.json";
    fn validate(&self) -> Result<(), String> {
        if self.len() > 100 {
            return Err("Limit of 100 presets reached.".into());
        }
        let mut seen = HashSet::new();
        for p in self {
            p.validate()?;
            if !seen.insert(&p.id) {
                return Err("Duplicate preset ID.".into());
            }
        }
        Ok(())
    }
}

fn save(items: &mut Vec<Preset>, input: PresetInput) -> Result<Preset, String> {
    let editing = input.id.is_some();
    let item = Preset {
        id: input.id.unwrap_or_else(|| Uuid::new_v4().to_string()),
        name: input.name.trim().to_owned(),
        profile: input.profile,
        lighting: input.lighting,
        battery_limiter: input.battery_limiter,
        boot_sound: input.boot_sound,
        backlight_timeout: input.backlight_timeout,
        fan_mode: input.fan_mode,
        fan_manual: input.fan_manual,
        fan_curve: input.fan_curve,
        zones: input.zones,
        keyboard_effect: input.keyboard_effect,
        lcd_override: input.lcd_override,
        usb_charging: input.usb_charging,
    };
    item.validate()?;
    if editing {
        let previous = items
            .iter_mut()
            .find(|p| p.id == item.id)
            .ok_or("Preset not found.")?;
        *previous = item.clone();
    } else {
        // A retry after a visible rename must not create an identical second row.
        if items.iter().any(|existing| {
            let mut candidate = item.clone();
            candidate.id.clone_from(&existing.id);
            candidate == *existing
        }) {
            return Err(
                "Identical preset already saved. Reload and review the existing row.".into(),
            );
        }
        items.push(item.clone());
    }
    Ok(item)
}

#[tauri::command]
pub fn list_presets(app: AppHandle) -> Result<Vec<Preset>, String> {
    storage::load(&app)
}

#[tauri::command]
pub fn save_preset(
    app: AppHandle,
    preset: PresetInput,
    expected_preset: Option<Preset>,
) -> Result<Preset, String> {
    storage::update(&app, |items: &mut Vec<Preset>| {
        if let Some(id) = &preset.id {
            let original = expected_preset
                .as_ref()
                .ok_or("Reopen the preset before saving.")?;
            reviewed_index(items, id, original)?;
        } else if expected_preset.is_some() {
            return Err("PRESET_STALE: Cannot create a preset from an edit request.".into());
        }
        save(items, preset)
    })
}

#[tauri::command]
pub fn delete_preset(
    app: AppHandle,
    id: String,
    expected_preset: Preset,
) -> Result<ActionResult, String> {
    validate_id(&id)?;
    storage::update(&app, |items: &mut Vec<Preset>| {
        let index = reviewed_index(items, &id, &expected_preset)?;
        items.remove(index);
        Ok(ActionResult {
            message: "Preset deleted.".into(),
        })
    })
}

fn reviewed_index(items: &[Preset], id: &str, expected: &Preset) -> Result<usize, String> {
    items
        .iter()
        .position(|p| p.id == id && p == expected)
        .ok_or_else(|| {
            "PRESET_STALE: Preset changed or was deleted. Reload and review the saved row.".into()
        })
}

fn reviewed(mut items: Vec<Preset>, id: &str, expected: &Preset) -> Result<Preset, String> {
    let index = reviewed_index(&items, id, expected)?;
    Ok(items.swap_remove(index))
}

#[tauri::command]
pub async fn apply_preset(
    app: AppHandle,
    id: String,
    expected_preset: Preset,
    reviewed_features: Vec<String>,
    confirmed_profile: Option<String>,
) -> Result<PresetApplyResult, String> {
    blocking_mutation(move || {
        // Consume the checked snapshot. Never look up the ID again between steps.
        let items = list_presets(app.clone())
            .map_err(|e| format!("PRESET_STALE: Cannot verify the saved preset. {e}"))?;
        let preset = reviewed(items, &id, &expected_preset)?;
        if reviewed_features.iter().any(|key| key == "profile") {
            super::performance::confirm(
                preset.profile.as_deref().unwrap_or_default(),
                confirmed_profile.as_deref(),
            )?;
        }
        let current = snapshot()?;
        super::broker::preset(|| {
            preset.apply(|change| {
                if current.runtime.mutation_hold {
                    return Err(predator_core::process::HOLD.into());
                }
                if !reviewed_features.contains(&change.feature()) || !change.supported(&current) {
                    return Err(
                        "UNSUPPORTED: Unavailable at review or preflight. No request sent.".into(),
                    );
                }
                super::lighting_history::execute(&app, change)
            })
        })
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn input() -> PresetInput {
        serde_json::from_value(json!({
            "id":null,"name":"Work","profile":"quiet","lighting":[],
            "batteryLimiter":false,"bootSound":null,"backlightTimeout":null,"fanMode":null
        }))
        .unwrap()
    }

    #[test]
    fn only_the_reviewed_row_can_apply() {
        let mut items = vec![];
        let p = save(&mut items, input()).unwrap();
        assert!(save(&mut items, input()).is_err());
        assert_eq!(items.len(), 1);
        assert_eq!(reviewed(items.clone(), &p.id, &p).unwrap(), p);
        for (key, value) in [
            ("profile", json!("performance")),
            ("name", json!("Other")),
            ("batteryLimiter", json!(null)),
            ("bootSound", json!(true)),
            ("backlightTimeout", json!(false)),
            ("fanMode", json!("auto")),
            ("fanManual", json!({"cpu":60,"gpu":70})),
            (
                "zones",
                json!([{"zone":1,"color":"000000","brightness":20}]),
            ),
            (
                "keyboardEffect",
                json!({"effect":"wave","color":"123456","brightness":80,"speed":5,"direction":1}),
            ),
            ("lcdOverride", json!(false)),
            ("usbCharging", json!(0)),
            ("fanCurve", json!(FanCurve::default())),
            (
                "lighting",
                json!([{"device":"lid","color":"#010101","brightness":20}]),
            ),
        ] {
            let mut data = serde_json::to_value(&p).unwrap();
            data[key] = value;
            let changed = serde_json::from_value(data).unwrap();
            assert!(reviewed(vec![changed], &p.id, &p)
                .unwrap_err()
                .starts_with("PRESET_STALE:"));
        }
        assert!(reviewed(vec![], &p.id, &p)
            .unwrap_err()
            .starts_with("PRESET_STALE:"));
        assert!(reviewed(items, &Uuid::new_v4().to_string(), &p).is_err());
    }

    #[test]
    fn stops_on_uncertainty_and_reports_remaining_steps() {
        let mut p = save(&mut vec![], input()).unwrap();
        p.boot_sound = Some(true);
        let result = p
            .apply(|change| {
                assert!(matches!(change, Change::Profile(_)));
                Err("MUTATION_UNCERTAIN: lost confirmation".into())
            })
            .unwrap();
        assert_eq!(result.steps.len(), 3);
        assert!(result.steps[0].message.starts_with("MUTATION_UNCERTAIN:"));
        assert!(result.steps[1..]
            .iter()
            .all(|s| !s.success && s.message.starts_with("SKIPPED:")));
    }

    #[test]
    fn extended_records_are_exclusive_and_never_auto_approved() {
        let base = save(&mut vec![], input()).unwrap();
        assert!(base.session_eligible().is_ok());
        let zone = json!({"zone":1,"color":"123456","brightness":60});
        let effect =
            json!({"effect":"wave","color":"123456","brightness":60,"speed":5,"direction":1});
        let pair = json!({"cpu":60,"gpu":80});
        let record = |patch: serde_json::Value| {
            let mut value = serde_json::to_value(&base).unwrap();
            value
                .as_object_mut()
                .unwrap()
                .extend(patch.as_object().unwrap().clone());
            serde_json::from_value::<Preset>(value)
        };
        for patch in [
            json!({"zones":[zone,zone]}),
            json!({"zones":[zone],"keyboardEffect":effect}),
            json!({"fanManual":pair,"fanMode":"auto"}),
            json!({"fanManual":pair,"fanCurve":FanCurve::default()}),
            json!({"fanManual":{"cpu":49,"gpu":80}}),
            json!({"usbCharging":1}),
            json!({"batteryCalibration":true}),
            json!({"gpuMux":true}),
        ] {
            assert!(record(patch).map_or(true, |p| p.validate().is_err()));
        }
        for patch in [
            json!({"zones":[zone]}),
            json!({"keyboardEffect":effect}),
            json!({"fanManual":pair}),
            json!({"fanCurve":FanCurve::default()}),
            json!({"lcdOverride":false}),
            json!({"usbCharging":0}),
            json!({"lighting":[{"device":"lid","color":"123456","brightness":70}]}),
        ] {
            let p = record(patch).unwrap();
            assert!(p.validate().is_ok() && p.session_eligible().is_err());
        }
    }

    #[test]
    fn zone_steps_are_distinct_and_curve_copies_cannot_dispatch() {
        let mut row = save(&mut vec![], input()).unwrap();
        row.profile = None;
        row.battery_limiter = None;
        row.fan_curve = Some(FanCurve::default());
        row.zones = vec![
            Zone {
                zone: 3,
                color: "123456".into(),
                brightness: 50,
            },
            Zone {
                zone: 2,
                color: "abcdef".into(),
                brightness: 80,
            },
        ];
        let mut calls = Vec::new();
        let result = row
            .apply(|change| {
                calls.push(change.feature());
                match change {
                    Change::LightingZone(3, ..) => Err("UNSUPPORTED: unavailable".into()),
                    Change::LightingZone(2, ..) => Ok(ActionResult {
                        message: "accepted".into(),
                    }),
                    _ => panic!("unexpected dispatch"),
                }
            })
            .unwrap();
        assert_eq!(
            calls,
            ["lighting.keyboard.zone.3", "lighting.keyboard.zone.2"]
        );
        assert!(result.steps[0].message.starts_with("UNSUPPORTED:"));
        assert!(result.steps[1].success);
        assert!(result.steps[2].message.starts_with("SKIPPED:"));
    }

    #[test]
    fn counts_trimmed_unicode_scalars() {
        let mut row = input();
        row.name = format!("  {}  ", "🦀".repeat(80));
        assert_eq!(
            save(&mut vec![], row.clone()).unwrap().name.chars().count(),
            80
        );
        row.name.push('x');
        assert!(save(&mut vec![], row.clone()).is_err());
        row.name = "a\u{0080}b".into();
        assert!(save(&mut vec![], row).is_err());
    }

    #[test]
    fn rejects_invalid_and_empty_presets() {
        let mut items = vec![];
        let mut p = input();
        p.id = Some("../other".into());
        assert!(save(&mut items, p).is_err());
        let mut p = input();
        p.profile = None;
        p.battery_limiter = None;
        assert!(save(&mut items, p).is_err());
        let mut p = input();
        p.lighting.push(Light {
            device: "all".into(),
            color: "#000000".into(),
            brightness: 10,
        });
        assert!(save(&mut items, p).is_err());
        assert!(items.is_empty());
    }

    #[test]
    fn round_trip_edit_and_partial_failure() {
        let mut items = vec![];
        let p = save(&mut items, input()).unwrap();
        let mut edit: PresetInput =
            serde_json::from_value(serde_json::to_value(&p).unwrap()).unwrap();
        assert_eq!(edit.id.as_ref(), Some(&p.id));
        edit.name = "Updated".into();
        let p = save(&mut items, edit).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].name, "Updated");
        let result = p
            .apply(|change| match change {
                Change::Profile(_) => Err("Unavailable".into()),
                Change::BatteryLimiter(false) => Ok(ActionResult {
                    message: "Disabled".into(),
                }),
                _ => panic!("unexpected change"),
            })
            .unwrap();
        assert_eq!(result.message, "Applied 1 of 2 changes.");
        assert!(!result.steps[0].success);
        assert!(result.steps[1].success);
        assert_eq!(result.steps[1].feature, "batteryLimiter");
    }

    #[test]
    fn cancelled_authorization_stops_all_remaining_prompts() {
        let p = save(&mut vec![], input()).unwrap();
        let result = p
            .apply(|change| {
                assert!(matches!(change, Change::Profile(_)));
                Err(predator_core::process::AUTH_DENIED.into())
            })
            .unwrap();
        assert!(result.steps[1].message.starts_with("SKIPPED:"));
        assert!(!result
            .message
            .starts_with(predator_core::process::UNCERTAIN));
    }

    #[test]
    fn failed_steps_prevent_a_later_manual_fan_request() {
        let mut p = save(&mut vec![], input()).unwrap();
        p.fan_manual = Some(ManualPair { cpu: 60, gpu: 70 });
        let result = p
            .apply(|change| match change {
                Change::Profile(_) => Err("declined".into()),
                Change::BatteryLimiter(false) => Ok(ActionResult {
                    message: "disabled".into(),
                }),
                _ => panic!("unsafe manual request after failure"),
            })
            .unwrap();
        assert!(result.steps[1].success);
        assert!(result.steps[2].message.starts_with("SKIPPED:"));
        assert!(!result.steps[2].success);
    }
}
