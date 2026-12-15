import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setUsbCharging = async (level: number): Promise<ActionResult> => {
  return invoke<ActionResult>("set_usb_charging", { level });
};
