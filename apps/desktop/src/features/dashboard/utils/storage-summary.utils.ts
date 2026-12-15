import type { Translator } from "../../../shared/i18n/translator.utils";
import type {
  StorageVolume,
  SystemInfo,
} from "../../../shared/types/control-snapshot.type";
import {
  formatBytes,
  formatPercent,
  getRatioPercent,
} from "../../../shared/utils/format.utils.ts";

export interface StorageVolumeSummary {
  id: string;
  name: string;
  // Where it is mounted, or that it is not.
  location: string;
  isMounted: boolean;
  capacity: string;
  // Null when the system does not report it.
  usage: string | null;
  percentLabel: string | null;
  percent: number | null;
}

export interface StorageDriveSummary {
  id: string;
  name: string;
  capacity: string;
  volumes: StorageVolumeSummary[];
}

export interface StorageSummary {
  total: string | null;
  note: string | null;
  drives: StorageDriveSummary[];
}

const toVolumeSummary = (
  i18n: Translator,
  volume: StorageVolume,
): StorageVolumeSummary => {
  const isMounted = volume.mountPoint !== null;

  return {
    id: volume.id,
    name: volume.label ?? volume.mountPoint ?? volume.id,
    location:
      volume.mountPoint !== null
        ? `${i18n.t("storage.mounted")} · ${volume.mountPoint}`
        : i18n.t("storage.unmounted"),
    isMounted,
    capacity: formatBytes(i18n, volume.totalBytes),
    usage:
      volume.usedBytes !== null && volume.availableBytes !== null
        ? i18n.t("storage.usage", {
            used: formatBytes(i18n, volume.usedBytes),
            free: formatBytes(i18n, volume.availableBytes),
          })
        : null,
    percentLabel:
      volume.usagePercent !== null
        ? formatPercent(i18n, volume.usagePercent)
        : null,
    percent: volume.usagePercent,
  };
};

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
      drives: system.storageDevices.map((device) => ({
        id: device.id,
        name: device.model ?? i18n.t("storage.unknownDrive"),
        capacity: formatBytes(i18n, device.totalBytes),
        volumes: device.volumes.map((volume) => toVolumeSummary(i18n, volume)),
      })),
    };
  }

  const root = toRootVolume(system);

  return {
    total,
    note: root ? i18n.t("storage.rootOnly") : i18n.t("common.notReported"),
    drives: root
      ? [
          {
            id: "root",
            name: i18n.t("storage.rootVolume"),
            capacity: formatBytes(i18n, root.totalBytes),
            volumes: [toVolumeSummary(i18n, root)],
          },
        ]
      : [],
  };
};
