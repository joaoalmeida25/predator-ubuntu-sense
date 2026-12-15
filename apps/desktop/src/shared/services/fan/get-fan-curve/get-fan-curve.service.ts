import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { FanCurve } from "../../../types/fan-curve.type";

export const getFanCurve = async (): Promise<FanCurve> => {
  return invoke<FanCurve>("get_fan_curve");
};
