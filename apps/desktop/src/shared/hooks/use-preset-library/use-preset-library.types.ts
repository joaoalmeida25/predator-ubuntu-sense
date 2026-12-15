import type { AsyncState } from "../../types/async-state.type";
import type {
  Preset,
  PresetApplyResult,
  PresetInput,
} from "../../types/preset.type";

export interface PresetApplyReport {
  presetName: string;
  // Null when the whole request failed; `error` then carries the reason.
  result: PresetApplyResult | null;
  error: string | null;
}

export interface ReconciledDraft {
  draftKey: number;
  presetId: string;
}

export interface PresetLibraryState {
  // Rows may only be applied while the status is "success".
  presetsState: AsyncState<Preset[]>;
  applyReport: PresetApplyReport | null;
  notice: string | null;
  // Presets rejected as stale, awaiting an explicit review.
  reviewRequiredIds: string[];
  // Saving and deleting are blocked until the stored list is read again.
  isStorageUncertain: boolean;
  // Links an unconfirmed creation to the record found after reloading.
  reconciledDraft: ReconciledDraft | null;
}

export interface PresetLibraryServices {
  list: () => Promise<Preset[]>;
  save: (input: PresetInput, expectedPreset: Preset | null) => Promise<Preset>;
  remove: (presetId: string, expectedPreset: Preset) => Promise<{ message: string }>;
  apply: (preset: Preset, reviewedFeatures: string[], confirmedProfile: string | null) => Promise<PresetApplyResult>;
}

export interface PresetLibraryActions {
  reload: () => Promise<void>;
  save: (input: PresetInput, draftKey: number, original: Preset | null) => Promise<Preset | null>;
  remove: (original: Preset) => Promise<boolean>;
  apply: (preset: Preset, reviewedFeatures: string[], confirmedProfile: string | null) => Promise<void>;
  confirmReview: (presetId: string) => void;
  dismissReport: () => void;
  dismissNotice: () => void;
}

export interface UsePresetLibraryResult
  extends PresetLibraryState,
    PresetLibraryActions {}
