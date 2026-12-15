import type { PresetApplyResult } from "../types/preset.type";

// Fixed prefixes of backend error and step messages.
export const PRESET_STALE_PREFIX = "PRESET_STALE:";
export const MUTATION_UNCERTAIN_PREFIX = "MUTATION_UNCERTAIN:";
export const STORAGE_UNCERTAIN_PREFIX = "STORAGE_UNCERTAIN:";
export const SKIPPED_PREFIX = "SKIPPED:";

export const isPresetStaleMessage = (message: string): boolean => {
  return message.startsWith(PRESET_STALE_PREFIX);
};

export const isMutationUncertainMessage = (message: string): boolean => {
  return message.startsWith(MUTATION_UNCERTAIN_PREFIX);
};

export const isStorageUncertainMessage = (message: string): boolean => {
  return message.startsWith(STORAGE_UNCERTAIN_PREFIX);
};

export const findUncertainMutation = (
  result: PresetApplyResult,
): string | null => {
  return (
    [...result.steps.map((step) => step.message), result.message].find(
      isMutationUncertainMessage,
    ) ?? null
  );
};
