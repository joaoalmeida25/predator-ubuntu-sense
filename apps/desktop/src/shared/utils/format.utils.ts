import type { Translator } from "../i18n/translator.utils.ts";

export const isKnownNumber = (
  value: number | null | undefined,
): value is number => {
  return typeof value === "number" && Number.isFinite(value);
};

const formatKnown = (
  i18n: Translator,
  value: number | null,
  format: (value: number) => string,
): string => {
  return isKnownNumber(value) ? format(value) : i18n.t("common.notAvailable");
};

export const formatText = (i18n: Translator, value: string | null): string => {
  return value?.trim() ? value : i18n.t("common.notAvailable");
};

export const formatPercent = (
  i18n: Translator,
  value: number | null,
): string => {
  return formatKnown(i18n, value, (known) =>
    i18n.number(Math.round(known) / 100, { style: "percent" }),
  );
};

export const formatTemperature = (
  i18n: Translator,
  value: number | null,
): string => {
  return formatKnown(i18n, value, (known) =>
    i18n.number(Math.round(known), {
      style: "unit",
      unit: "celsius",
      unitDisplay: "short",
    }),
  );
};

export const formatRpm = (i18n: Translator, value: number | null): string => {
  return formatKnown(
    i18n,
    value,
    (known) => `${i18n.number(Math.round(known))} RPM`,
  );
};

export const formatWatts = (i18n: Translator, value: number | null): string => {
  return formatKnown(
    i18n,
    value,
    (known) => `${i18n.number(known, { maximumFractionDigits: 1 })} W`,
  );
};

export const formatFrequency = (
  i18n: Translator,
  megahertz: number | null,
): string => {
  return formatKnown(i18n, megahertz, (known) =>
    known >= 1000
      ? `${i18n.number(known / 1000, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} GHz`
      : `${i18n.number(Math.round(known))} MHz`,
  );
};

export const formatBytes = (i18n: Translator, value: number | null): string => {
  if (!isKnownNumber(value) || value < 0) {
    return i18n.t("common.notAvailable");
  }

  const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
  let amount = value;
  let unitIndex = 0;

  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }

  const digits = unitIndex < 3 ? 0 : 1;

  return `${i18n.number(amount, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${units[unitIndex]}`;
};

// "x of y", or the part that is known.
export const formatUsage = (
  i18n: Translator,
  used: number | null,
  total: number | null,
): string => {
  if (used !== null && total !== null) {
    return i18n.t("metric.usedOfTotal", {
      used: formatBytes(i18n, used),
      total: formatBytes(i18n, total),
    });
  }

  return formatBytes(i18n, total);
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
