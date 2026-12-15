import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { Preset, PresetApplyResult } from "../../../types/preset.type";

// The backend applies the preset only if the stored record still equals this one.
export const applyPreset = async (
  expectedPreset: Preset,
  reviewedFeatures: string[],
  confirmedProfile: string | null,
): Promise<PresetApplyResult> => {
  return invoke<PresetApplyResult>("apply_preset", {
    id: expectedPreset.id,
    expectedPreset,
    reviewedFeatures,
    confirmedProfile,
  });
};
