import { getDeviceLabel, getEffectLabel, getFanModeLabel, getUsbChargingLabel } from "../../../../shared/i18n/label.utils";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactElement } from "react";

import type { ControlSnapshot } from "../../../../shared/types/control-snapshot.type";
import type { PresetInput } from "../../../../shared/types/preset.type";
import {
  DEFAULT_DRAFT_BRIGHTNESS,
  DEFAULT_DRAFT_COLOR,
  toHexColor,
} from "../../../../shared/utils/color.utils";
import { getProfileLabel } from "../../../../shared/utils/profile-label.utils";
import type { UsePresetEditorResult } from "../../hooks/use-preset-editor/use-preset-editor.types";
import { describeCurve, getDraftError } from "../../utils/preset-draft.utils";
import { PresetEditorView } from "./preset-editor-view.component";
import type {
  PresetEditorViewProps,
  PresetLightingRow,
  PresetSelectField,
  PresetSelectOption,
} from "./preset-editor-view.types";

interface PresetEditorProps {
  i18n: Translator;
  editor: UsePresetEditorResult;
  snapshot: ControlSnapshot | null;
  isSaving: boolean;
  isBusy: boolean;
  isSaveBlocked: boolean;
  onSave: (draft: PresetInput) => void;
}

// Keeps a saved value selectable even when the system no longer reports it.
const getChoiceOptions = (
  i18n: Translator,
  choices: { value: string; label: string }[],
  selected: string | null,
  formatMissing: (value: string) => string = (value) => value,
): PresetSelectOption[] => {
  const options = choices.map((choice) => ({ ...choice, isDisabled: false }));

  if (selected !== null && !options.some((item) => item.value === selected)) {
    options.push({
      value: selected,
      label: i18n.t("presets.notAvailable", { value: formatMissing(selected) }),
      isDisabled: false,
    });
  }

  return [{ value: "", label: i18n.t("presets.unchanged"), isDisabled: false }, ...options];
};

const toToggleValue = (value: boolean | null): string => {
  if (value === null) {
    return "";
  }

  return value ? "on" : "off";
};

const fromToggleValue = (value: string): boolean | null => {
  return value === "" ? null : value === "on";
};

export const PresetEditor = ({
  i18n,
  editor,
  snapshot,
  isSaving,
  isBusy,
  isSaveBlocked,
  onSave,
}: PresetEditorProps): ReactElement => {
  const { draft, change, setLighting, removeLighting, startNew } = editor;
  const capabilities = snapshot?.capabilities;

  const getToggleField = (
    id: "batteryLimiter" | "bootSound" | "backlightTimeout" | "lcdOverride",
    label: string,
  ): PresetSelectField => {
    const isAvailable = capabilities?.[id].available ?? false;

    return {
      id,
      label,
      value: toToggleValue(draft[id]),
      options: [
        { value: "", label: i18n.t("presets.unchanged"), isDisabled: false },
        {
          value: "on",
          label: i18n.t("power.enable"),
          isDisabled: !isAvailable && draft[id] !== true,
        },
        {
          value: "off",
          label: i18n.t("power.disable"),
          isDisabled: !isAvailable && draft[id] !== false,
        },
      ],
      onChange: (value) => change({ [id]: fromToggleValue(value) }),
    };
  };

  const manual = draft.fanManual;
  const curve = draft.fanCurve ?? editor.curve;
  const fanValue = manual ? "manual" : draft.fanCurve ? "curve" : draft.fanMode;
  const effect = draft.keyboardEffect;
  const wholeKeyboard = draft.lighting.some((light) => light.device === "keyboard");
  const sliders: PresetEditorViewProps["sliders"] = [];
  if (manual) {
    for (const side of ["cpu", "gpu"] as const) {
      sliders.push({
        label: i18n.t(side === "cpu" ? "performance.cpuFan" : "performance.gpuFan"), min: 50, max: 100, value: manual[side],
        onChange: (value) => change({ fanManual: { ...manual, [side]: value } }),
      });
    }
  }
  if (effect) {
    sliders.push({
      label: i18n.t("presets.effectSpeed"), min: 1, max: 9, value: effect.speed,
      onChange: (speed) => change({ keyboardEffect: { ...effect, speed } }),
    });
    if (effect.effect === "wave") sliders.push({
      label: i18n.t("lighting.direction"), min: 1, max: 2, value: effect.direction,
      onChange: (direction) => change({ keyboardEffect: { ...effect, direction } }),
    });
  }

  const selectFields: PresetSelectField[] = [
    {
      id: "profile",
      label: i18n.t("setting.performanceProfile"),
      value: draft.profile ?? "",
      options: getChoiceOptions(
        i18n,
        snapshot && capabilities?.performanceProfile.available
          ? snapshot.performance.profiles.map((profile) => ({
              value: profile.id,
              label: getProfileLabel(profile.id, profile.label, i18n),
            }))
          : [],
        draft.profile,
        (value) => getProfileLabel(value, undefined, i18n),
      ),
      onChange: (value) => change({ profile: value || null }),
    },
    {
      id: "fanMode",
      label: i18n.t("setting.fanMode"),
      value: fanValue ?? "",
      options: getChoiceOptions(i18n, [
        ...(snapshot && capabilities?.fanMode.available
          ? snapshot.performance.fanModes.map((value) => ({ value, label: getFanModeLabel(i18n, value) })) : []),
        ...(capabilities?.fanManual.available ? [{ value: "manual", label: i18n.t("presets.manualPair") }] : []),
        ...(curve ? [{ value: "curve", label: i18n.t("presets.copyCurve") }] : []),
      ], fanValue, (value) => getFanModeLabel(i18n, value)),
      onChange: (value) => change({
        fanMode: value && value !== "manual" && value !== "curve" ? value : null,
        fanManual: value === "manual" ? manual ?? { cpu: 100, gpu: 100 } : null,
        fanCurve: value === "curve" ? curve : null,
      }),
    },
    {
      id: "keyboardEffect",
      label: i18n.t("presets.keyboardEffect"),
      value: effect?.effect ?? "",
      options: getChoiceOptions(
        i18n,
        !wholeKeyboard && draft.zones.length === 0
          ? (snapshot?.lighting.effects ?? []).map((value) => ({ value, label: getEffectLabel(i18n, value) })) : [],
        effect?.effect ?? null,
        (value) => getEffectLabel(i18n, value),
      ),
      onChange: (value) => change({ keyboardEffect: value ? {
        effect: value, speed: effect?.speed ?? 5, direction: value === "wave" ? 1 : 0,
        color: effect?.color ?? DEFAULT_DRAFT_COLOR,
        brightness: effect?.brightness ?? DEFAULT_DRAFT_BRIGHTNESS,
      } : null }),
    },
    getToggleField("lcdOverride", i18n.t("setting.lcdOverride")),
    {
      id: "usbCharging",
      label: i18n.t("setting.usbCharging"),
      value: draft.usbCharging?.toString() ?? "",
      options: getChoiceOptions(i18n, capabilities?.usbCharging.available
        ? [0, 10, 20, 30].map((v) => ({ value: String(v), label: getUsbChargingLabel(i18n, v) })) : [],
        draft.usbCharging?.toString() ?? null, (value) => getUsbChargingLabel(i18n, Number(value))),
      onChange: (value) => change({ usbCharging: value ? Number(value) : null }),
    },
    getToggleField("batteryLimiter", i18n.t("setting.batteryLimiter")),
    getToggleField("bootSound", i18n.t("setting.bootSound")),
    getToggleField("backlightTimeout", i18n.t("setting.backlightTimeout")),
  ];

  const devices = snapshot?.lighting.devices ?? [];
  const deviceIds = [
    ...new Set([
      ...devices.filter((device) => device.id !== "button").map((device) => device.id),
      ...draft.lighting.map((entry) => entry.device),
    ]),
  ];

  const lightingRows = deviceIds.map((deviceId): PresetLightingRow => {
    const device = devices.find((item) => item.id === deviceId);
    const entry = draft.lighting.find((item) => item.device === deviceId);
    const isSupported = Boolean(
      device?.available && (deviceId !== "keyboard" || (!effect && draft.zones.length === 0)),
    );
    const color =
      toHexColor(entry?.color ?? device?.color ?? null) ?? DEFAULT_DRAFT_COLOR;
    const brightness =
      entry?.brightness ?? device?.brightness ?? DEFAULT_DRAFT_BRIGHTNESS;
    const next = { device: deviceId, color, brightness };

    return {
      deviceId,
      label: getDeviceLabel(i18n, deviceId, device?.label),
      note: isSupported ? null : i18n.t("presets.noteUnavailable"),
      isIncluded: entry !== undefined,
      canToggle: entry !== undefined || isSupported,
      color,
      brightness,
      onIncludedChange: (isIncluded) =>
        isIncluded ? setLighting(next) : removeLighting(deviceId),
      onColorChange: (value) => setLighting({ ...next, color: value }),
      onBrightnessChange: (value) =>
        setLighting({ ...next, brightness: value }),
    };
  });

  if (effect) {
    lightingRows.push({
      deviceId: "effect", label: getEffectLabel(i18n, effect.effect), note: i18n.t("presets.noteWholeKeyboard"),
      canToggle: true, isIncluded: true, color: toHexColor(effect.color) ?? DEFAULT_DRAFT_COLOR, brightness: effect.brightness,
      onIncludedChange: () => change({ keyboardEffect: null }),
      onColorChange: (color) => change({ keyboardEffect: { ...effect, color } }),
      onBrightnessChange: (brightness) => change({ keyboardEffect: { ...effect, brightness } }),
    });
  }
  const availableZones = snapshot?.lighting.zones ?? [];
  const zoneNumbers = new Set([...availableZones, ...draft.zones.map((z) => z.zone)]);
  for (const zone of zoneNumbers) {
    const stored = draft.zones.find((z) => z.zone === zone);
    const entry = stored ?? { zone, color: DEFAULT_DRAFT_COLOR, brightness: DEFAULT_DRAFT_BRIGHTNESS };
    const supported = !effect && !wholeKeyboard && availableZones.includes(zone);
    const replace = (next: typeof entry): void =>
      change({ zones: draft.zones.map((z) => z.zone === zone ? next : z) });
    lightingRows.push({
      deviceId: "zone-" + zone, label: i18n.t("presets.zoneRow", { zone }),
      note: supported ? null : i18n.t("presets.noteUnavailable"),
      canToggle: !!stored || supported, isIncluded: !!stored,
      color: toHexColor(entry.color) ?? DEFAULT_DRAFT_COLOR, brightness: entry.brightness,
      onIncludedChange: (include) => change({
        zones: include ? [...draft.zones, entry] : draft.zones.filter((z) => z.zone !== zone),
      }),
      onColorChange: (color) => replace({ ...entry, color }),
      onBrightnessChange: (brightness) => replace({ ...entry, brightness }),
    });
  }

  return (
    <PresetEditorView
      i18n={i18n}
      sliders={sliders}
      curveSummary={draft.fanCurve ? describeCurve(draft.fanCurve, i18n)
        : manual ? i18n.t("presets.manualWarning") : null}
      isExisting={draft.id !== null}
      name={draft.name}
      selectFields={selectFields}
      lightingRows={lightingRows}
      validationMessage={getDraftError(draft, i18n)}
      isSaving={isSaving}
      isBusy={isBusy}
      isSaveBlocked={isSaveBlocked}
      onNameChange={(name) => change({ name })}
      onSave={() => onSave(draft)}
      onStartNew={startNew}
    />
  );
};
