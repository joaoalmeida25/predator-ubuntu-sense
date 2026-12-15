import { invoke } from "@tauri-apps/api/core";

import type { FanCurve } from "../../../types/fan-curve.type";

export const saveFanCurve = async (curve: FanCurve): Promise<FanCurve> => {
  return invoke<FanCurve>("save_fan_curve", { curve });
};
