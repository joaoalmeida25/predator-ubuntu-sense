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

export const getDraftError = (draft: PresetInput): string | null => {
  const name = draft.name.trim();

  if (!name) {
    return "Enter a preset name.";
  }

  if ([...name].length > MAX_PRESET_NAME_LENGTH) {
    return `Use at most ${MAX_PRESET_NAME_LENGTH} characters in the name.`;
  }

  if (/\p{Cc}/u.test(name)) {
    return "Remove control characters from the name.";
  }

  if ([draft.fanMode, draft.fanManual, draft.fanCurve].filter((v) => v !== null).length > 1) {
    return "Choose a fan mode, manual pair or stored curve.";
  }
  if ([draft.lighting.some((l) => l.device === "keyboard"), draft.zones.length > 0,
      draft.keyboardEffect !== null].filter(Boolean).length > 1) {
    return "Choose static keyboard lighting, zones or one effect.";
  }
  if (!hasPresetChanges(draft)) {
    return "Choose at least one setting to change.";
  }

  return null;
};

// Lists every stored value, since this is what the user authorizes on apply.
export const describePreset = (preset: Preset): string => {
  const parts: string[] = [];
  const addToggle = (label: string, value: boolean | null): void => {
    if (value !== null) {
      parts.push(`${label} ${value ? "on" : "off"}`);
    }
  };

  if (preset.profile !== null) {
    parts.push(`Profile ${getProfileLabel(preset.profile)}`);
  }

  if (preset.fanMode !== null) {
    parts.push(`Fan mode ${preset.fanMode}`);
  }

  for (const entry of preset.lighting) {
    parts.push(
      `${entry.device} lighting ${entry.color} at ${entry.brightness}%`,
    );
  }

  addToggle("Battery limiter", preset.batteryLimiter);
  addToggle("Boot sound", preset.bootSound);
  addToggle("Backlight timeout", preset.backlightTimeout);

  addToggle("LCD overdrive", preset.lcdOverride);
  if (preset.usbCharging !== null) parts.push("USB charging " + (preset.usbCharging === 0 ? "off" : preset.usbCharging + "%"));
  if (preset.fanManual) {
    parts.push(`Manual CPU ${preset.fanManual.cpu}% GPU ${preset.fanManual.gpu}%. May persist. Prepare independent recovery before applying.`);
  }
  if (preset.fanCurve) parts.push("Curve configuration only " + describeCurve(preset.fanCurve));
  for (const zone of preset.zones) {
    parts.push(`Zone ${zone.zone} ${zone.color} at ${zone.brightness}%`);
  }
  const e = preset.keyboardEffect;
  if (e) parts.push(`Keyboard ${e.effect} ${e.color} at ${e.brightness}%, speed ${e.speed}, direction ${e.direction}`);

  return parts.join(" · ") || "No settings";
};

export const describeCurve = (curve: NonNullable<Preset["fanCurve"]>): string => {
  const { policy } = curve;
  const points = (side: "cpu" | "gpu"): string =>
    curve[side].map((p) => `${p.temperatureC}°C/${p.percent}%`).join(", ");
  return `CPU ${points("cpu")} GPU ${points("gpu")} · hysteresis ${policy.hysteresisC}°C, dwell ${policy.minDwellSeconds}s, stale ${policy.staleAfterSeconds}s, maximum ${policy.maxTemperatureC}°C`;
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
): PresetSupport => {
  const { capabilities, lighting, performance } = snapshot;
  const unavailable: string[] = [];
  const reviewedFeatures: string[] = [];
  const check = (key: string, label: string, supported: boolean): void => {
    if (supported) reviewedFeatures.push(key);
    else unavailable.push(label);
  };
  if (preset.profile !== null) {
    check("profile", "performance profile", capabilities.performanceProfile.available &&
      performance.profiles.some((profile) => profile.id === preset.profile));
  }
  if (preset.fanMode !== null) {
    check("fanMode", "fan mode", capabilities.fanMode.available &&
      performance.fanModes.includes(preset.fanMode));
  }
  if (preset.fanManual) check("fanManual", "manual fans", capabilities.fanManual.available);
  if (preset.fanCurve) unavailable.push("curve (configuration only)");
  for (const { device } of preset.lighting) {
    check("lighting." + device, device + " lighting",
      lighting.devices.some((d) => d.id === device && d.available));
  }
  for (const { zone } of preset.zones) {
    check("lighting.keyboard.zone." + zone, "zone " + zone,
      capabilities.lighting.available && lighting.zones.includes(zone));
  }
  const effect = preset.keyboardEffect?.effect;
  if (effect) check("lighting.keyboard.effect." + effect, effect,
    capabilities.lighting.available && lighting.effects.includes(effect));
  for (const [key, label] of [
    ["batteryLimiter", "battery limiter"], ["bootSound", "boot sound"],
    ["backlightTimeout", "backlight timeout"], ["lcdOverride", "LCD overdrive"],
    ["usbCharging", "USB charging"],
  ] as const) {
    if (preset[key] !== null) check(key, label, capabilities[key].available);
  }
  return { executableCount: reviewedFeatures.length, reviewedFeatures, unavailable };
};
