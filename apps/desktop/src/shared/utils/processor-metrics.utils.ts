import type { DetailListItem } from "../components/detail-list/detail-list-view.types";
import type { MeterViewProps } from "../components/meter/meter-view.types";
import type { Translator } from "../i18n/translator.utils";
import type { Telemetry } from "../types/control-snapshot.type";
import {
  formatFrequency,
  formatPercent,
  formatTemperature,
  formatUsage,
  formatWatts,
} from "./format.utils.ts";

export interface ProcessorMetrics {
  meters: MeterViewProps[];
  items: DetailListItem[];
}

const getMeters = (
  i18n: Translator,
  temperature: number | null,
  load: number | null,
): MeterViewProps[] => [
  {
    label: i18n.t("metric.temperature"),
    value: formatTemperature(i18n, temperature),
    // The track reads as 0 to 100 °C.
    percent: temperature,
    tone: "accent",
  },
  {
    label: i18n.t("metric.load"),
    value: formatPercent(i18n, load),
    percent: load,
    tone: "cyan",
  },
];

export const getCpuMetrics = (
  i18n: Translator,
  telemetry: Telemetry,
): ProcessorMetrics => ({
  meters: getMeters(i18n, telemetry.cpuTemperatureC, telemetry.cpuUsagePercent),
  items: [
    {
      id: "cpuFrequency",
      label: i18n.t("metric.frequency"),
      value: formatFrequency(i18n, telemetry.cpuFrequencyMhz),
    },
    {
      id: "cpuPower",
      label: i18n.t("metric.power"),
      value: telemetry.cpuPowerWatts === null
        ? i18n.t(telemetry.desktopPowerStatus === "closed" ? "metric.cpuPowerLocked" :
          telemetry.desktopPowerStatus === "busy" ? "metric.cpuPowerBusy" : "metric.cpuEnergyUnavailable")
        : formatWatts(i18n, telemetry.cpuPowerWatts),
    },
  ],
});

export const getGpuMetrics = (
  i18n: Translator,
  telemetry: Telemetry,
): ProcessorMetrics => ({
  meters: getMeters(i18n, telemetry.gpuTemperatureC, telemetry.gpuUsagePercent),
  items: [
    {
      id: "gpuCoreClock",
      label: i18n.t("metric.coreClock"),
      value: formatFrequency(i18n, telemetry.gpuCoreClockMhz),
    },
    {
      id: "gpuMemoryClock",
      label: i18n.t("metric.memoryClock"),
      value: formatFrequency(i18n, telemetry.gpuMemoryClockMhz),
    },
    {
      id: "gpuPower",
      label: i18n.t("metric.power"),
      value: formatWatts(i18n, telemetry.gpuPowerWatts),
    },
    {
      id: "gpuMemory",
      label: i18n.t("metric.videoMemory"),
      value: formatUsage(
        i18n,
        telemetry.gpuMemoryUsedBytes,
        telemetry.gpuMemoryTotalBytes,
      ),
    },
  ],
});
