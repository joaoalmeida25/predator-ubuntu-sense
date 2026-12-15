import type { MessageKey } from "./en-us.dictionary.ts";
import type { MessageParams, Translator } from "./translator.utils.ts";

type LabelParam = MessageParams[string];

// Maps give no meaning to IDs such as "constructor", unlike plain objects.
const EFFECTS = new Map<string, MessageKey>([
  ["breathing", "effect.breathing"],
  ["neon", "effect.neon"],
  ["wave", "effect.wave"],
  ["zoom", "effect.zoom"],
  ["meteor", "effect.meteor"],
  ["twinkling", "effect.twinkling"],
]);

const FAN_MODES = new Map<string, MessageKey>([
  ["auto", "fanMode.auto"],
  ["max", "fanMode.max"],
  ["manual", "fanMode.manual"],
]);

const DEVICES = new Map<string, MessageKey>([
  ["keyboard", "device.keyboard"],
  ["lid", "device.lid"],
  ["button", "device.button"],
]);

const FEATURES = new Map<string, MessageKey>([
  ["profile", "feature.profile"],
  ["fanMode", "feature.fanMode"],
  ["fanManual", "feature.fanManual"],
  ["fanCurve", "feature.fanCurve"],
  ["batteryLimiter", "feature.batteryLimiter"],
  ["bootSound", "feature.bootSound"],
  ["backlightTimeout", "feature.backlightTimeout"],
  ["lcdOverride", "feature.lcdOverride"],
  ["usbCharging", "feature.usbCharging"],
  ["lighting.keyboard", "feature.keyboard"],
  ["lighting.lid", "feature.lid"],
]);

const translate = (
  i18n: Translator,
  labels: ReadonlyMap<string, MessageKey>,
  id: string,
  fallback: string,
): string => {
  const key = labels.get(id);

  return key ? i18n.t(key) : fallback;
};

export const toFanModeParam = (mode: string): LabelParam => {
  const key = FAN_MODES.get(mode);

  return key ? { key } : mode;
};

export const toDeviceParam = (deviceId: string): LabelParam => {
  const key = DEVICES.get(deviceId);

  return key ? { key } : deviceId;
};

// Unknown IDs keep what the system reported.
export const getEffectLabel = (i18n: Translator, effect: string): string => {
  return translate(i18n, EFFECTS, effect, effect);
};

export const getFanModeLabel = (i18n: Translator, mode: string): string => {
  return translate(i18n, FAN_MODES, mode, mode);
};

export const getDeviceLabel = (
  i18n: Translator,
  deviceId: string,
  reportedLabel?: string,
): string => {
  return translate(i18n, DEVICES, deviceId, reportedLabel?.trim() || deviceId);
};

// Names the preset steps, which the backend identifies by dotted IDs.
export const getFeatureLabel = (
  i18n: Translator,
  featureId: string,
): string => {
  const key = FEATURES.get(featureId);

  if (key) {
    return i18n.t(key);
  }

  const zone = /^lighting\.keyboard\.zone\.(\d+)$/.exec(featureId);

  if (zone) {
    return i18n.t("feature.zone", { zone: zone[1] });
  }

  const effect = /^lighting\.keyboard\.effect\.(.+)$/.exec(featureId);

  if (effect) {
    return i18n.t("feature.effect", { effect: getEffectLabel(i18n, effect[1]) });
  }

  const device = /^lighting\.(.+)$/.exec(featureId);

  return device
    ? i18n.t("feature.lighting", { device: getDeviceLabel(i18n, device[1]) })
    : featureId;
};

export const getUsbChargingLabel = (i18n: Translator, level: number): string =>
  level === 0 ? i18n.t("power.usbOff") : i18n.t("power.usbLevel", { level });
