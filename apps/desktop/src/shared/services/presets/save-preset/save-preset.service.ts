import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { Preset, PresetInput } from "../../../types/preset.type";

export const savePreset = async (preset: PresetInput, expectedPreset: Preset | null): Promise<Preset> => {
  return invoke<Preset>("save_preset", { preset, expectedPreset });
};
