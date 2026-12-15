import { invoke } from "@tauri-apps/api/core";

import type { ActionResult } from "../../../types/action-result.type";

export const setBootSound = async (enabled: boolean): Promise<ActionResult> => {
  return invoke<ActionResult>("set_boot_sound", { enabled });
};
