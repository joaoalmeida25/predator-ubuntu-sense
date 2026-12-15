import { invoke } from "@tauri-apps/api/core";

import type { ActionResult } from "../../../types/action-result.type";

export const setBacklightTimeout = async (
  enabled: boolean,
): Promise<ActionResult> => {
  return invoke<ActionResult>("set_backlight_timeout", { enabled });
};
