import { invoke } from "@tauri-apps/api/core";

import type { FanCurve } from "../../../types/fan-curve.type";

export const getFanCurve = async (): Promise<FanCurve> => {
  return invoke<FanCurve>("get_fan_curve");
};
