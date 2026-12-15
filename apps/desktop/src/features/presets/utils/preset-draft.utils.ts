import { getEffectLabel, getFanModeLabel, getFeatureLabel, getUsbChargingLabel } from "../../../shared/i18n/label.utils.ts";
import { englishTranslator, type Translator } from "../../../shared/i18n/translator.utils.ts";
import type { MessageKey } from "../../../shared/i18n/en-us.dictionary.ts";
import { formatPercent, formatTemperature } from "../../../shared/utils/format.utils.ts";
import type { ControlSnapshot } from "../../../shared/types/control-snapshot.type";
import type { Preset, PresetInput } from "../../../shared/types/preset.type";
import { getProfileLabel } from "../../../shared/utils/profile-label.utils.ts";

// Counted in Unicode code points after trimming, as the backend does.
export const MAX_PRESET_NAME_LENGTH = 80;

export const createEmptyDraft = (): PresetInput => ({
  id: null,
  name: "",
  profile: null,
  lighting: [],
  batteryLimiter: null,
  bootSound: null,
  backlightTimeout: null,
  fanMode: null,
  fanManual: null,
  fanCurve: null,
  zones: [],
  keyboardEffect: null,
  lcdOverride: null,
  usbCharging: null,
});

export const toDraft = (preset: Preset): PresetInput => ({
  ...structuredClone(preset),
});

export const hasPresetChanges = (draft: PresetInput): boolean => {
  return (
    draft.fanManual !== null || draft.fanCurve !== null ||
    draft.keyboardEffect !== null || draft.zones.length > 0 ||
    draft.lcdOverride !== null || draft.usbCharging !== null ||
    draft.profile !== null ||
    draft.fanMode !== null ||
    draft.batteryLimiter !== null ||
    draft.bootSound !== null ||
    draft.backlightTimeout !== null ||
    draft.lighting.length > 0
  );
};

export const getDraftError = (draft: PresetInput, i18n: Translator = englishTranslator): string | null => {
  const name = draft.name.trim();

  if (!name) {
    return i18n.t("presets.error.name");
  }

  if ([...name].length > MAX_PRESET_NAME_LENGTH) {
    return i18n.t("presets.error.length", { limit: MAX_PRESET_NAME_LENGTH });
  }

  if (/\p{Cc}/u.test(name)) {
    return i18n.t("presets.error.control");
  }

  if ([draft.fanMode, draft.fanManual, draft.fanCurve].filter((v) => v !== null).length > 1) {
    return i18n.t("presets.error.fan");
  }
  if ([draft.lighting.some((l) => l.device === "keyboard"), draft.zones.length > 0,
      draft.keyboardEffect !== null].filter(Boolean).length > 1) {
    return i18n.t("presets.error.lighting");
  }
  if (!hasPresetChanges(draft)) {
    return i18n.t("presets.error.empty");
  }

  return null;
};

// Lists every stored value, since this is what the user authorizes on apply.
export const describePreset = (
  preset: Preset,
  i18n: Translator = englishTranslator,
): string => {
  const parts: string[] = [];
  const addToggle = (label: MessageKey, value: boolean | null): void => {
    if (value !== null) {
      parts.push(i18n.t("presets.part.toggle", {
        name: { key: label }, state: { key: value ? "common.on" : "common.off" },
      }));
    }
  };

  if (preset.profile !== null) {
    parts.push(i18n.t("presets.part.profile", {
      profile: getProfileLabel(preset.profile, undefined, i18n),
    }));
  }
  if (preset.fanMode !== null) {
    parts.push(i18n.t("presets.part.fanMode", { mode: getFanModeLabel(i18n, preset.fanMode) }));
  }
  for (const entry of preset.lighting) {
    parts.push(i18n.t("presets.part.light", {
      name: getFeatureLabel(i18n, `lighting.${entry.device}`),
      color: entry.color, brightness: entry.brightness,
    }));
  }

  addToggle("setting.batteryLimiter", preset.batteryLimiter);
  addToggle("setting.bootSound", preset.bootSound);
  addToggle("setting.backlightTimeout", preset.backlightTimeout);
  addToggle("setting.lcdOverride", preset.lcdOverride);
  if (preset.usbCharging !== null) {
    parts.push(i18n.t("presets.part.toggle", {
      name: { key: "setting.usbCharging" }, state: getUsbChargingLabel(i18n, preset.usbCharging),
    }));
  }
  if (preset.fanManual) {
    parts.push(i18n.t("presets.part.manual", { cpu: preset.fanManual.cpu, gpu: preset.fanManual.gpu }));
  }
  if (preset.fanCurve) {
    parts.push(i18n.t("presets.part.curve", { curve: describeCurve(preset.fanCurve, i18n) }));
  }
  for (const zone of preset.zones) {
    parts.push(i18n.t("presets.part.light", {
      name: i18n.t("lighting.zoneName", { zone: zone.zone }),
      color: zone.color, brightness: zone.brightness,
    }));
  }
  const effect = preset.keyboardEffect;
  if (effect) {
    parts.push(i18n.t("presets.part.effect", {
      effect: getEffectLabel(i18n, effect.effect), color: effect.color,
      brightness: effect.brightness, speed: effect.speed, direction: effect.direction,
    }));
  }

  return parts.join(" · ") || i18n.t("presets.part.none");
};

export const describeCurve = (
  curve: NonNullable<Preset["fanCurve"]>,
  i18n: Translator = englishTranslator,
): string => {
  const { policy } = curve;
  const points = (side: "cpu" | "gpu"): string =>
    curve[side].map((point) =>
      `${formatTemperature(i18n, point.temperatureC)}/${formatPercent(i18n, point.percent)}`,
    ).join(", ");

  return i18n.t("presets.curveSummary", {
    cpu: points("cpu"), gpu: points("gpu"), hysteresis: policy.hysteresisC,
    dwell: policy.minDwellSeconds, stale: policy.staleAfterSeconds, maximum: policy.maxTemperatureC,
  });
};

export interface PresetSupport {
  reviewedFeatures: string[];
  executableCount: number;
  // Settings the current snapshot does not report as supported.
  unavailable: string[];
}

export const getPresetSupport = (
  preset: Preset,
  snapshot: ControlSnapshot,
  i18n: Translator = englishTranslator,
): PresetSupport => {
  const { capabilities, lighting, performance } = snapshot;
  const unavailable: string[] = [];
  const reviewedFeatures: string[] = [];
  const check = (key: string, supported: boolean): void => {
    if (supported) reviewedFeatures.push(key);
    else unavailable.push(getFeatureLabel(i18n, key));
  };
  if (preset.profile !== null) {
    check("profile", capabilities.performanceProfile.available &&
      performance.profiles.some((profile) => profile.id === preset.profile));
  }
  if (preset.fanMode !== null) {
    check("fanMode", capabilities.fanMode.available &&
      performance.fanModes.includes(preset.fanMode));
  }
  if (preset.fanManual) check("fanManual", capabilities.fanManual.available);
  if (preset.fanCurve) unavailable.push(getFeatureLabel(i18n, "fanCurve"));
  for (const { device } of preset.lighting) {
    check("lighting." + device,
      lighting.devices.some((d) => d.id === device && d.available));
  }
  for (const { zone } of preset.zones) {
    check("lighting.keyboard.zone." + zone,
      capabilities.lighting.available && lighting.zones.includes(zone));
  }
  const effect = preset.keyboardEffect?.effect;
  if (effect) check("lighting.keyboard.effect." + effect,
    capabilities.lighting.available && lighting.effects.includes(effect));
  for (const key of [
    "batteryLimiter", "bootSound", "backlightTimeout", "lcdOverride", "usbCharging",
  ] as const) {
    if (preset[key] !== null) check(key, capabilities[key].available);
  }
  return { executableCount: reviewedFeatures.length, reviewedFeatures, unavailable };
};
