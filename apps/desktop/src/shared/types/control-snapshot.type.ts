import type { PerformanceProfile } from "./performance-profile.type";

export interface Capability {
  available: boolean;
  reason: string | null;
}

export interface FanReading {
  id: string;
  label: string;
  rpm: number | null;
}

export interface FanPair {
  cpu: number;
  gpu: number;
}

export interface LightingDevice {
  id: string;
  label: string;
  available: boolean;
  reason: string | null;
  color: string | null;
  brightness: number | null;
}

export interface StorageVolume {
  id: string;
  label: string | null;
  // Null when the volume is not mounted; usage is unknown in that case.
  mountPoint: string | null;
  totalBytes: number | null;
  usedBytes: number | null;
  availableBytes: number | null;
  usagePercent: number | null;
}

export interface StorageDevice {
  id: string;
  model: string | null;
  totalBytes: number | null;
  volumes: StorageVolume[];
}

export interface BaseSystemInfo {
  model: string | null;
  biosVersion: string | null;
  kernel: string | null;
  osVersion: string | null;
  cpuModel: string | null;
  gpuModel: string | null;
  memoryTotalBytes: number | null;
  memoryUsedBytes: number | null;
  // Root filesystem only.
  storageTotalBytes: number | null;
  storageAvailableBytes: number | null;
}

export interface SystemInfo extends BaseSystemInfo {
  // Raw capacity of the physical drives, not filesystem space.
  storagePhysicalTotalBytes: number | null;
  storageDevices: StorageDevice[];
}

export interface BaseTelemetry {
  cpuTemperatureC: number | null;
  gpuTemperatureC: number | null;
  cpuUsagePercent: number | null;
  gpuUsagePercent: number | null;
  batteryPercent: number | null;
  acConnected: boolean | null;
  fans: FanReading[];
}

export interface ExtendedTelemetry {
  cpuFrequencyMhz: number | null;
  cpuPowerWatts: number | null;
  gpuMemoryTotalBytes: number | null;
  gpuMemoryUsedBytes: number | null;
  gpuPowerWatts: number | null;
  gpuCoreClockMhz: number | null;
  gpuMemoryClockMhz: number | null;
}

export interface Telemetry extends BaseTelemetry, ExtendedTelemetry {
  desktopPowerStatus?: "closed" | "busy" | "active";
}

export interface PerformanceState {
  currentProfile: string | null;
  profiles: PerformanceProfile[];
  fanMode: string | null;
  fanModes: string[];
  // Driver-reported setting, not a measured speed.
  fanSpeed: FanPair | null;
}

export interface LightingState {
  devices: LightingDevice[];
  rawState: string | null;
  zones: number[];
  effects: string[];
  lidEffects: never[];
}

export interface PowerState {
  batteryCalibration: boolean | null;
  batteryLimiter: boolean | null;
  bootSound: boolean | null;
  backlightTimeout: boolean | null;
  lcdOverride: boolean | null;
  usbCharging: number | null;
}

export type HoldStatus = "clear" | "held" | "unknown";

export interface RuntimeState {
  holdStatus: HoldStatus;
  mutationHold: boolean;
  hotkeyDeviceAvailable: boolean | null;
  wmiHotkeysAvailable: boolean;
  linuwuLoaded: boolean;
  platformProfileUsable: boolean;
  platformProfileAvailable: boolean;
  nitroSenseAvailable: boolean;
  predatorSenseAvailable: boolean;
  eneRgbAvailable: boolean | null;
  acerRgbAvailable: boolean;
  acerRgbDeviceAvailable: boolean;
  acerRgbdActive: boolean | null;
  damxDaemonActive: boolean | null;
}

export interface Capabilities {
  batteryCalibration: Capability;
  lightingProbe: Capability;
  lidLighting: Capability;
  gpuMux: Capability;
  modeKey: Capability;
  predatorSenseKey: Capability;
  performanceProfile: Capability;
  fanMode: Capability;
  fanManual: Capability;
  fanCurve: Capability;
  fanCurvePreview: Capability;
  lighting: Capability;
  batteryLimiter: Capability;
  bootSound: Capability;
  backlightTimeout: Capability;
  lcdOverride: Capability;
  usbCharging: Capability;
}

export interface RecoveryPlan {
  hold: boolean;
  holdStatus: HoldStatus;
  fanSpeed: FanPair | null;
  fanMode: string | null;
  calibrationRunning: boolean | null;
  steps: string[];
  warnings: string[];
}

export interface LightingRequestReceipt {
  color: string;
  brightness: number;
}

export interface LightingEffectReceipt extends LightingRequestReceipt {
  effect: string;
  speed: number;
  direction: number;
}

export interface LightingHistory {
  keyboard: LightingRequestReceipt | null;
  zones: (LightingRequestReceipt | null)[];
  effect: LightingEffectReceipt | null;
  lid: LightingRequestReceipt | null;
}

export interface ControlSnapshot {
  display: { internalPanelGpu: "integrated" | "discrete" | null };
  system: SystemInfo;
  telemetry: Telemetry;
  performance: PerformanceState;
  lighting: LightingState;
  lightingHistory?: LightingHistory;
  power: PowerState;
  runtime: RuntimeState;
  capabilities: Capabilities;
  diagnostics: string[];
}

// What the backend sends. An older one omits the added fields, so they are
// untrusted until normalized.
export type ReportedSnapshot = Omit<ControlSnapshot, "system" | "telemetry"> & {
  system: BaseSystemInfo & {
    storagePhysicalTotalBytes?: unknown;
    storageDevices?: unknown;
  };
  telemetry: BaseTelemetry & Partial<Record<keyof ExtendedTelemetry, unknown>>;
};
