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

export interface SystemInfo {
  model: string | null;
  biosVersion: string | null;
  kernel: string | null;
  osVersion: string | null;
  cpuModel: string | null;
  gpuModel: string | null;
  memoryTotalBytes: number | null;
  memoryUsedBytes: number | null;
  storageTotalBytes: number | null;
  storageAvailableBytes: number | null;
}

export interface Telemetry {
  cpuTemperatureC: number | null;
  gpuTemperatureC: number | null;
  cpuUsagePercent: number | null;
  gpuUsagePercent: number | null;
  batteryPercent: number | null;
  acConnected: boolean | null;
  fans: FanReading[];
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

export interface ControlSnapshot {
  display: { internalPanelGpu: "integrated" | "discrete" | null };
  system: SystemInfo;
  telemetry: Telemetry;
  performance: PerformanceState;
  lighting: LightingState;
  power: PowerState;
  runtime: RuntimeState;
  capabilities: Capabilities;
  diagnostics: string[];
}
