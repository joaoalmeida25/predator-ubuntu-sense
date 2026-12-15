import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setFanMode = async (mode: string): Promise<ActionResult> => {
  return invoke<ActionResult>("set_fan_mode", { mode });
};
