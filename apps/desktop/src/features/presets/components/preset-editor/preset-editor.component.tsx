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
  editor: UsePresetEditorResult;
  snapshot: ControlSnapshot | null;
  isSaving: boolean;
  isBusy: boolean;
  isSaveBlocked: boolean;
  onSave: (draft: PresetInput) => void;
}

const UNCHANGED_OPTION: PresetSelectOption = {
  value: "",
  label: "Don't change",
  isDisabled: false,
};

// Keeps a saved value selectable even when the system no longer reports it.
const getChoiceOptions = (
  choices: { value: string; label: string }[],
  selected: string | null,
  formatMissing: (value: string) => string = (value) => value,
): PresetSelectOption[] => {
  const options = choices.map((choice) => ({ ...choice, isDisabled: false }));

  if (selected !== null && !options.some((item) => item.value === selected)) {
    options.push({
      value: selected,
      label: `${formatMissing(selected)} (not currently available)`,
      isDisabled: false,
    });
  }

  return [UNCHANGED_OPTION, ...options];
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
        UNCHANGED_OPTION,
        {
          value: "on",
          label: "Enable",
          isDisabled: !isAvailable && draft[id] !== true,
        },
        {
          value: "off",
          label: "Disable",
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
        label: side.toUpperCase() + " fan %", min: 50, max: 100, value: manual[side],
        onChange: (value) => change({ fanManual: { ...manual, [side]: value } }),
      });
    }
  }
  if (effect) {
    sliders.push({
      label: "Effect speed", min: 1, max: 9, value: effect.speed,
      onChange: (speed) => change({ keyboardEffect: { ...effect, speed } }),
    });
    if (effect.effect === "wave") sliders.push({
      label: "Wave direction", min: 1, max: 2, value: effect.direction,
      onChange: (direction) => change({ keyboardEffect: { ...effect, direction } }),
    });
  }

  const selectFields: PresetSelectField[] = [
    {
      id: "profile",
      label: "Performance profile",
      value: draft.profile ?? "",
      options: getChoiceOptions(
        snapshot && capabilities?.performanceProfile.available
          ? snapshot.performance.profiles.map((profile) => ({
              value: profile.id,
              label: getProfileLabel(profile.id, profile.label),
            }))
          : [],
        draft.profile,
        getProfileLabel,
      ),
      onChange: (value) => change({ profile: value || null }),
    },
    {
      id: "fanMode",
      label: "Fan mode",
      value: fanValue ?? "",
      options: getChoiceOptions([
        ...(snapshot && capabilities?.fanMode.available
          ? snapshot.performance.fanModes.map((value) => ({ value, label: value })) : []),
        ...(capabilities?.fanManual.available ? [{ value: "manual", label: "Manual pair" }] : []),
        ...(curve ? [{ value: "curve", label: "Copy curve (configuration only)" }] : []),
      ], fanValue),
      onChange: (value) => change({
        fanMode: value && value !== "manual" && value !== "curve" ? value : null,
        fanManual: value === "manual" ? manual ?? { cpu: 100, gpu: 100 } : null,
        fanCurve: value === "curve" ? curve : null,
      }),
    },
    {
      id: "keyboardEffect",
      label: "Keyboard effect",
      value: effect?.effect ?? "",
      options: getChoiceOptions(
        !wholeKeyboard && draft.zones.length === 0
          ? (snapshot?.lighting.effects ?? []).map((value) => ({ value, label: value })) : [],
        effect?.effect ?? null,
      ),
      onChange: (value) => change({ keyboardEffect: value ? {
        effect: value, speed: effect?.speed ?? 5, direction: value === "wave" ? 1 : 0,
        color: effect?.color ?? DEFAULT_DRAFT_COLOR,
        brightness: effect?.brightness ?? DEFAULT_DRAFT_BRIGHTNESS,
      } : null }),
    },
    getToggleField("lcdOverride", "LCD overdrive"),
    {
      id: "usbCharging",
      label: "USB charging",
      value: draft.usbCharging?.toString() ?? "",
      options: getChoiceOptions(capabilities?.usbCharging.available
        ? [0, 10, 20, 30].map((v) => ({ value: String(v), label: v === 0 ? "Off" : v + "%" })) : [],
        draft.usbCharging?.toString() ?? null),
      onChange: (value) => change({ usbCharging: value ? Number(value) : null }),
    },
    getToggleField("batteryLimiter", "Battery limiter"),
    getToggleField("bootSound", "Boot sound"),
    getToggleField("backlightTimeout", "Backlight timeout"),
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
      label: device?.label ?? deviceId,
      note: isSupported ? null : "Not currently available",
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
      deviceId: "effect", label: effect.effect, note: "Whole keyboard",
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
      deviceId: "zone-" + zone, label: "Keyboard zone " + zone,
      note: supported ? null : "Not currently available",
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
      sliders={sliders}
      curveSummary={draft.fanCurve ? describeCurve(draft.fanCurve)
        : manual ? "Manual speeds may persist. Prepare independent recovery before applying." : null}
      isExisting={draft.id !== null}
      name={draft.name}
      selectFields={selectFields}
      lightingRows={lightingRows}
      validationMessage={getDraftError(draft)}
      isSaving={isSaving}
      isBusy={isBusy}
      isSaveBlocked={isSaveBlocked}
      onNameChange={(name) => change({ name })}
      onSave={() => onSave(draft)}
      onStartNew={startNew}
    />
  );
};
