export const NOT_AVAILABLE = "Not available";

const isKnownNumber = (value: number | null): value is number => {
  return value !== null && Number.isFinite(value);
};

export const formatText = (value: string | null): string => {
  return value?.trim() ? value : NOT_AVAILABLE;
};

export const formatPercent = (value: number | null): string => {
  return isKnownNumber(value) ? `${Math.round(value)}%` : NOT_AVAILABLE;
};

export const formatTemperature = (value: number | null): string => {
  return isKnownNumber(value) ? `${Math.round(value)} °C` : NOT_AVAILABLE;
};

export const formatRpm = (value: number | null): string => {
  return isKnownNumber(value) ? `${Math.round(value)} RPM` : NOT_AVAILABLE;
};

export const formatBytes = (value: number | null): string => {
  if (!isKnownNumber(value) || value < 0) {
    return NOT_AVAILABLE;
  }

  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let amount = value;
  let unitIndex = 0;

  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }

  return `${amount.toFixed(unitIndex < 3 ? 0 : 1)} ${units[unitIndex]}`;
};

export const getRatioPercent = (
  part: number | null,
  total: number | null,
): number | null => {
  if (!isKnownNumber(part) || !isKnownNumber(total) || total <= 0) {
    return null;
  }

  return Math.max(0, Math.min((part / total) * 100, 100));
};
