import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { Preset } from "../../../types/preset.type";

export const listPresets = async (): Promise<Preset[]> => {
  return invoke<Preset[]>("list_presets");
};
