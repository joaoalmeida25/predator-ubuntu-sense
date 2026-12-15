import { invoke } from "@tauri-apps/api/core";

import type { ActionResult } from "../../../types/action-result.type";

export const setBatteryLimiter = async (
  enabled: boolean,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_battery_limiter", { enabled });
};
