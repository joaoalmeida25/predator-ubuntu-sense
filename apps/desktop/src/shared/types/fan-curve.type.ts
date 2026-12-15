import type { FanPair } from "./control-snapshot.type";

export interface CurvePreview {
  phase: "following" | "recovering" | "halted";
  proposed: FanPair | null;
  reason: "curve" | "overTemperature" | "staleSample" | "missingReading" | "onBattery" | "clockError" | null;
}

export interface FanCurvePoint {
  temperatureC: number;
  percent: number;
}

export interface CurvePolicy {
  hysteresisC: number;
  minDwellSeconds: number;
  staleAfterSeconds: number;
  maxTemperatureC: number;
}

export interface FanCurve {
  policy: CurvePolicy;
  cpu: FanCurvePoint[];
  gpu: FanCurvePoint[];
}
