import { invoke } from "@tauri-apps/api/core";

import type { ActionResult } from "../../../types/action-result.type";

export const setLighting = async (
  device: string,
  color: string,
  brightness: number,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_lighting", { device, color, brightness });
};
