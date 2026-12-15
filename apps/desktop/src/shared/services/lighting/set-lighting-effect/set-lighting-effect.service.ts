import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ActionResult } from "../../../types/action-result.type";

export const setLightingEffect = async (
  effect: string,
  color: string,
  brightness: number,
  speed: number,
  direction: number,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_lighting_effect", {
    effect,
    color,
    brightness,
    speed,
    direction,
  });
};
