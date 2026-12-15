import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setFanSpeeds = async (
  cpu: number,
  gpu: number,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_fan_speeds", { cpu, gpu });
};
