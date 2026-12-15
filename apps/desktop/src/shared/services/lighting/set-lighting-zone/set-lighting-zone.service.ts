import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setLightingZone = async (
  zone: number,
  color: string,
  brightness: number,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_lighting_zone", { zone, color, brightness });
};
