import type { FanPair } from "./control-snapshot.type";
import type { FanCurve } from "./fan-curve.type";

export interface PresetZone {
  zone: number;
  color: string;
  brightness: number;
}

export interface PresetEffect {
  effect: string;
  color: string;
  brightness: number;
  speed: number;
  direction: number;
}

export interface PresetLighting {
  device: string;
  color: string;
  brightness: number;
}

export interface PresetInput {
  id: string | null;
  name: string;
  profile: string | null;
  lighting: PresetLighting[];
  batteryLimiter: boolean | null;
  bootSound: boolean | null;
  backlightTimeout: boolean | null;
  fanMode: string | null;
  fanManual: FanPair | null;
  fanCurve: FanCurve | null;
  zones: PresetZone[];
  keyboardEffect: PresetEffect | null;
  lcdOverride: boolean | null;
  usbCharging: number | null;
}

export interface Preset extends PresetInput {
  id: string;
}

export interface PresetApplyStep {
  feature: string;
  success: boolean;
  message: string;
}

export interface PresetApplyResult {
  message: string;
  steps: PresetApplyStep[];
}
