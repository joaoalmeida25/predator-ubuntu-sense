import { invoke } from "@tauri-apps/api/core";

import type { Preset } from "../../../types/preset.type";

export const listPresets = async (): Promise<Preset[]> => {
  return invoke<Preset[]>("list_presets");
};
