import type { Translator } from "../../../shared/i18n/translator.utils";
import type {
  StorageDevice,
  StorageVolume,
  SystemInfo,
} from "../../../shared/types/control-snapshot.type";
import {
  formatBytes,
  formatPercent,
  getRatioPercent,
} from "../../../shared/utils/format.utils.ts";

// How much of the physical drive the numbers below cover.
export type StorageCoverage = "complete" | "partial" | "unknown";

export interface StorageDriveSummary {
  id: string;
  name: string;
  // Raw capacity of the physical drive, not filesystem space.
  physicalCapacity: string;
  // The area the usage was measured on. Null when nothing was measured.
  measuredCapacity: string | null;
  used: string;
  free: string;
  percentLabel: string;
  // Null leaves the donut empty and unfilled: unknown is not 0%.
  percent: number | null;
  coverage: StorageCoverage;
  isRootFallback: boolean;
}

export interface StorageSummary {
  total: string | null;
  note: string | null;
  drives: StorageDriveSummary[];
}

interface MeasuredVolume {
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
}

interface DriveMeasure {
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  // Volumes that could not be measured, such as unmounted partitions.
  skippedCount: number;
}

const isKnown = (value: number | null): value is number =>
  value !== null && Number.isSafeInteger(value) && value >= 0;

const toMeasuredVolume = (volume: StorageVolume): MeasuredVolume | null => {
  // An unmounted volume has no usage. Its capacity is never free space.
  if (
    volume.mountPoint === null ||
    !isKnown(volume.totalBytes) ||
    !isKnown(volume.usedBytes) ||
    !isKnown(volume.availableBytes) ||
    volume.totalBytes <= 0 ||
    volume.usedBytes > volume.totalBytes ||
    volume.availableBytes > volume.totalBytes ||
    volume.usedBytes > volume.totalBytes - volume.availableBytes
  ) {
    return null;
  }

  return {
    totalBytes: volume.totalBytes,
    usedBytes: volume.usedBytes,
    availableBytes: volume.availableBytes,
  };
};

// The backend identifies physical partitions and collapses bind mounts.
// Identical numeric readings on different IDs are not evidence of aliasing.
export const measureDrive = (volumes: StorageVolume[]): DriveMeasure => {
  const records = new Map<string, MeasuredVolume | null>();
  for (const volume of volumes) {
    const measured = toMeasuredVolume(volume);
    if (!records.has(volume.id)) {
      records.set(volume.id, measured);
      continue;
    }
    const previous = records.get(volume.id);
    if (!previous || !measured ||
        previous.totalBytes !== measured.totalBytes ||
        previous.usedBytes !== measured.usedBytes ||
        previous.availableBytes !== measured.availableBytes) {
      records.set(volume.id, null);
    }
  }
  const measure: DriveMeasure = {
    totalBytes: 0, usedBytes: 0, availableBytes: 0, skippedCount: 0,
  };
  for (const measured of records.values()) {
    if (measured === null) {
      measure.skippedCount += 1;
      continue;
    }
    measure.totalBytes += measured.totalBytes;
    measure.usedBytes += measured.usedBytes;
    measure.availableBytes += measured.availableBytes;
  }
  return measure;
};

const getCoverage = (
  measure: DriveMeasure,
  physicalBytes: number | null,
): StorageCoverage => {
  if (!Number.isSafeInteger(measure.totalBytes) || measure.totalBytes <= 0 ||
      (isKnown(physicalBytes) && measure.totalBytes > physicalBytes)) {
    return "unknown";
  }
  return measure.skippedCount === 0 && physicalBytes === measure.totalBytes
    ? "complete" : "partial";
};

const toDriveSummary = (
  i18n: Translator,
  id: string,
  name: string,
  physicalBytes: number | null,
  volumes: StorageVolume[],
  isRootFallback: boolean,
): StorageDriveSummary => {
  const measure = measureDrive(volumes);
  const coverage = getCoverage(measure, physicalBytes);
  const isMeasured = coverage !== "unknown";
  const percent = isMeasured
    ? getRatioPercent(measure.usedBytes, measure.totalBytes)
    : null;

  return {
    id,
    name,
    physicalCapacity: formatBytes(i18n, physicalBytes),
    measuredCapacity: isMeasured ? formatBytes(i18n, measure.totalBytes) : null,
    used: isMeasured
      ? formatBytes(i18n, measure.usedBytes)
      : i18n.t("common.notAvailable"),
    free: isMeasured
      ? formatBytes(i18n, measure.availableBytes)
      : i18n.t("common.notAvailable"),
    percentLabel: formatPercent(i18n, percent),
    percent,
    coverage,
    isRootFallback,
  };
};

const toDeviceSummary = (
  i18n: Translator,
  device: StorageDevice,
): StorageDriveSummary =>
  toDriveSummary(
    i18n,
    device.id,
    device.model ?? i18n.t("storage.unknownDrive"),
    device.totalBytes,
    device.volumes,
    false,
  );

// The only volume an older backend knows. Its free space excludes blocks
// reserved by the filesystem, so the rest is close to, not exactly, the usage.
const toRootVolume = (system: SystemInfo): StorageVolume | null => {
  const total = system.storageTotalBytes;
  const available = system.storageAvailableBytes;

  if (total === null) {
    return null;
  }

  const used =
    available !== null && available >= 0 && available <= total
      ? total - available
      : null;

  return {
    id: "root",
    label: null,
    mountPoint: "/",
    totalBytes: total,
    usedBytes: used,
    availableBytes: used !== null ? available : null,
    usagePercent: getRatioPercent(used, total),
  };
};

// The total is the reported one. Adding up volumes would count space twice.
export const getStorageSummary = (
  i18n: Translator,
  system: SystemInfo,
): StorageSummary => {
  const total =
    system.storagePhysicalTotalBytes !== null
      ? i18n.t("storage.total", {
          total: formatBytes(i18n, system.storagePhysicalTotalBytes),
        })
      : null;

  if (system.storageDevices.length > 0) {
    return {
      total,
      note: null,
      drives: system.storageDevices.map((device) =>
        toDeviceSummary(i18n, device),
      ),
    };
  }

  const root = toRootVolume(system);

  return {
    total,
    note: root ? i18n.t("storage.rootOnly") : i18n.t("common.notReported"),
    drives: root
      ? [
          toDriveSummary(
            i18n,
            "root",
            i18n.t("storage.rootVolume"),
            root.totalBytes,
            [root],
            true,
          ),
        ]
      : [],
  };
};
