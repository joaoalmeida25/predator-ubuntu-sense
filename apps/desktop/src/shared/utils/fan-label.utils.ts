import type { FanReading } from "../types/control-snapshot.type";

// Evidence: linuwu_sense.c maps acer-wmi fan channel index 0 to CPU and 1 to
// GPU. The driver exposes no sysfs labels, so telemetry falls back to
// "acer fan1"/"acer fan2" with ids "hwmonN-fan1"/"hwmonN-fan2".
const PHN16_73_MODEL = /\bPHN16-73\b/i;

const FALLBACK_FAN_NAMES: Record<string, { label: string; idSuffix: string }> =
  {
    "acer fan1": { label: "CPU Fan", idSuffix: "-fan1" },
    "acer fan2": { label: "GPU Fan", idSuffix: "-fan2" },
  };

// Only the exact fallback labels, on a recognized model, are renamed. Any other
// model, chip or label keeps the label reported by the backend. Ids and raw
// diagnostics are never touched.
export const getFanDisplayLabel = (
  model: string | null,
  fan: Pick<FanReading, "id" | "label">,
): string => {
  if (model === null || !PHN16_73_MODEL.test(model)) {
    return fan.label;
  }

  const match = Object.prototype.hasOwnProperty.call(FALLBACK_FAN_NAMES, fan.label)
    ? FALLBACK_FAN_NAMES[fan.label]
    : undefined;

  if (match === undefined || !/^hwmon\d+-fan[12]$/.test(fan.id)) {
    return fan.label;
  }

  return fan.id.endsWith(match.idSuffix) ? match.label : fan.label;
};
