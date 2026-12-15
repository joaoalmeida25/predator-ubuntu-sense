import { invoke } from "@tauri-apps/api/core";

import type { Preset } from "../../../types/preset.type";
import type { ActionResult } from "../../../types/action-result.type";

export const deletePreset = async (id: string, expectedPreset: Preset): Promise<ActionResult> => {
  return invoke<ActionResult>("delete_preset", { id, expectedPreset });
};
