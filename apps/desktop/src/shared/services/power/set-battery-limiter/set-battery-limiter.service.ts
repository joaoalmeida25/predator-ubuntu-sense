import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setBatteryLimiter = async (
  enabled: boolean,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_battery_limiter", { enabled });
};
