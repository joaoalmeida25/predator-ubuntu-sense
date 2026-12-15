import type {
  ControlSnapshot,
  ExtendedTelemetry,
  ReportedSnapshot,
  StorageDevice,
  StorageVolume,
} from "../types/control-snapshot.type";

export const MAX_STORAGE_DEVICES = 32;
export const MAX_VOLUMES_PER_DEVICE = 64;
const MAX_TEXT_LENGTH = 256;

const toNumber = (value: unknown, min: number, max: number): number | null => {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
    ? value
    : null;
};

const toClock = (value: unknown): number | null => {
  const clock = toNumber(value, 0, 50_000);

  return clock === 0 ? null : clock;
};

const toBytes = (value: unknown, min = 0): number | null => {
  return toNumber(value, min, Number.MAX_SAFE_INTEGER);
};

// A part is meaningless without its total, or when it exceeds it.
const toPart = (value: unknown, total: number | null): number | null => {
  const part = toBytes(value);

  return part !== null && total !== null && part <= total ? part : null;
};

const toText = (value: unknown): string | null => {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  return value.trim().slice(0, MAX_TEXT_LENGTH);
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

// Rows without an ID, and repeated IDs, are dropped so nothing counts twice.
const toRows = <TRow extends { id: string }>(
  value: unknown,
  limit: number,
  convert: (row: Record<string, unknown>, id: string) => TRow,
): TRow[] => {
  const rows = new Map<string, TRow>();

  for (const entry of Array.isArray(value) ? value : []) {
    if (rows.size >= limit) {
      break;
    }

    const id = isRecord(entry) ? toText(entry.id) : null;

    if (id !== null && !rows.has(id)) {
      rows.set(id, convert(entry as Record<string, unknown>, id));
    }
  }

  return [...rows.values()];
};

const toVolume = (row: Record<string, unknown>, id: string): StorageVolume => {
  const mountPoint = toText(row.mountPoint);
  const totalBytes = toBytes(row.totalBytes, 1);
  const isMounted = mountPoint !== null;
  let usedBytes = isMounted ? toPart(row.usedBytes, totalBytes) : null;
  let availableBytes = isMounted ? toPart(row.availableBytes, totalBytes) : null;

  if (
    totalBytes !== null &&
    usedBytes !== null &&
    availableBytes !== null &&
    usedBytes + availableBytes > totalBytes
  ) {
    usedBytes = null;
    availableBytes = null;
  }

  return {
    id,
    label: toText(row.label),
    mountPoint,
    totalBytes,
    usedBytes,
    availableBytes,
    usagePercent: isMounted ? toNumber(row.usagePercent, 0, 100) : null,
  };
};

const toDevice = (row: Record<string, unknown>, id: string): StorageDevice => ({
  id,
  model: toText(row.model),
  totalBytes: toBytes(row.totalBytes, 1),
  volumes: toRows(row.volumes, MAX_VOLUMES_PER_DEVICE, toVolume),
});

const toExtendedTelemetry = (
  telemetry: ReportedSnapshot["telemetry"],
): ExtendedTelemetry => {
  const gpuMemoryTotalBytes = toNumber(telemetry.gpuMemoryTotalBytes, 1, 2 ** 40);

  return {
    cpuFrequencyMhz: toClock(telemetry.cpuFrequencyMhz),
    cpuPowerWatts: toNumber(telemetry.cpuPowerWatts, 0, 2_000),
    gpuMemoryTotalBytes,
    gpuMemoryUsedBytes: toPart(telemetry.gpuMemoryUsedBytes, gpuMemoryTotalBytes),
    gpuPowerWatts: toNumber(telemetry.gpuPowerWatts, 0, 2_000),
    gpuCoreClockMhz: toClock(telemetry.gpuCoreClockMhz),
    gpuMemoryClockMhz: toClock(telemetry.gpuMemoryClockMhz),
  };
};

// Fills what an older backend omits with "unknown", never with a value. The
// capabilities and the rest of the snapshot pass through untouched.
export const normalizeSnapshot = (
  reported: ReportedSnapshot,
): ControlSnapshot => ({
  ...reported,
  system: {
    ...reported.system,
    storagePhysicalTotalBytes: toBytes(
      reported.system.storagePhysicalTotalBytes,
      1,
    ),
    storageDevices: toRows(
      reported.system.storageDevices,
      MAX_STORAGE_DEVICES,
      toDevice,
    ),
  },
  telemetry: {
    ...reported.telemetry,
    ...toExtendedTelemetry(reported.telemetry),
  },
});
