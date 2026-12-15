//! Local receipts for accepted desktop requests. Never used for dispatch.
use super::{
    control::{check_lighting, ActionResult, Change},
    storage::{self, Document},
};
use predator_core::{
    domain::{lighting::LightingRequest, rgb::RgbColor},
    process::UNCERTAIN,
};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::AppHandle;

static WRITES: Mutex<()> = Mutex::new(());
static HISTORY: Mutex<Option<LightingHistory>> = Mutex::new(None);

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct StaticRequest {
    color: String,
    brightness: u8,
}

impl StaticRequest {
    fn new(color: &str, brightness: u8) -> Self {
        Self {
            color: format!("#{}", color.trim_start_matches('#').to_ascii_lowercase()),
            brightness,
        }
    }

    fn validate(&self) -> Result<RgbColor, String> {
        if self.brightness > 100 {
            return Err("Invalid lighting receipt brightness.".into());
        }
        RgbColor::from_hex(&self.color)
    }
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct EffectRequest {
    color: String,
    brightness: u8,
    effect: String,
    speed: u8,
    direction: u8,
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct LightingHistory {
    keyboard: Option<StaticRequest>,
    zones: [Option<StaticRequest>; 4],
    effect: Option<EffectRequest>,
    lid: Option<StaticRequest>,
}

impl Document for LightingHistory {
    const FILE: &'static str = "lighting-history.json";

    fn validate(&self) -> Result<(), String> {
        for request in self
            .keyboard
            .iter()
            .chain(self.lid.iter())
            .chain(self.zones.iter().flatten())
        {
            request.validate()?;
        }
        if let Some(request) = &self.effect {
            check_lighting(&LightingRequest::Effect {
                color: RgbColor::from_hex(&request.color)?,
                brightness: request.brightness,
                effect: request.effect.clone(),
                speed: request.speed,
                direction: request.direction,
            })?;
        }
        Ok(())
    }
}

impl LightingHistory {
    fn clear_keyboard(&mut self) {
        self.keyboard = None;
        self.zones = Default::default();
        self.effect = None;
    }
}

pub(super) fn load(app: &AppHandle) -> LightingHistory {
    let Ok(mut cached) = HISTORY.lock() else {
        return LightingHistory::default();
    };
    if cached.is_none() {
        *cached = storage::load(app).ok();
    }
    cached.clone().unwrap_or_default()
}

pub(super) fn execute(app: &AppHandle, change: Change<'_>) -> Result<ActionResult, String> {
    let is_lid = match &change {
        Change::Lighting("lid", ..) => true,
        Change::Lighting("keyboard", ..)
        | Change::LightingZone(..)
        | Change::LightingEffect(..) => false,
        _ => return change.execute(),
    };
    // Serialize lighting writes and receipt recording across direct actions and
    // preset steps. The existing mutation runner still owns the hardware hold.
    let _write = WRITES
        .lock()
        .map_err(|_| predator_core::process::HOLD.to_owned())?;
    let result = change.execute();
    let uncertain = result
        .as_ref()
        .is_err_and(|error| error.starts_with(UNCERTAIN));
    if result.is_err() && !uncertain {
        return result;
    }

    let mut cached = HISTORY.lock().unwrap_or_else(|error| error.into_inner());
    let stored = storage::update(app, |history: &mut LightingHistory| {
        if uncertain {
            if is_lid {
                history.lid = None;
            } else {
                history.clear_keyboard();
            }
            return Ok(history.clone());
        }
        match change {
            Change::Lighting("lid", color, brightness) => {
                history.lid = Some(StaticRequest::new(color, brightness));
            }
            Change::Lighting("keyboard", color, brightness) => {
                history.clear_keyboard();
                history.keyboard = Some(StaticRequest::new(color, brightness));
            }
            Change::LightingZone(zone @ 1..=4, color, brightness) => {
                history.keyboard = None;
                history.effect = None;
                history.zones[usize::from(zone - 1)] = Some(StaticRequest::new(color, brightness));
            }
            Change::LightingEffect(effect, color, brightness, speed, direction) => {
                history.clear_keyboard();
                let request = StaticRequest::new(color, brightness);
                history.effect = Some(EffectRequest {
                    color: request.color,
                    brightness,
                    effect: effect.to_owned(),
                    speed,
                    direction,
                });
            }
            _ => unreachable!("lighting receipt is recorded only for validated requests"),
        }
        Ok(history.clone())
    });
    *cached = Some(stored.unwrap_or_else(|error| {
        predator_core::diagnostics::event(
            "desktop",
            "lighting_history",
            "error",
            serde_json::json!({"error": error}),
        );
        LightingHistory::default()
    }));
    result
}
