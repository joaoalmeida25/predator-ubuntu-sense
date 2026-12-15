import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { FanCurve } from "../../../types/fan-curve.type";

export const saveFanCurve = async (curve: FanCurve): Promise<FanCurve> => {
  return invoke<FanCurve>("save_fan_curve", { curve });
};
