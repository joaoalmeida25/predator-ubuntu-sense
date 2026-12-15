import type { Preset, PresetInput } from "../../../shared/types/preset.type";
import { createEmptyDraft, toDraft } from "./preset-draft.utils.ts";

export interface PresetDraftState {
  draft: PresetInput;
  original: Preset | null;
  // Changes when another preset, or a new one, is opened.
  draftKey: number;
  // Changes on every edit.
  revision: number;
}

export type PresetDraftTicket = Pick<PresetDraftState, "draftKey" | "revision">;

let lastDraftKey = 0;

export const openDraft = (preset?: Preset): PresetDraftState => {
  lastDraftKey += 1;

  return {
    original: preset ?? null,
    draft: preset ? toDraft(preset) : createEmptyDraft(),
    draftKey: lastDraftKey,
    revision: 0,
  };
};

export const reviseDraft = (
  state: PresetDraftState,
  draft: PresetInput,
): PresetDraftState => ({ ...state, draft, revision: state.revision + 1 });

// Applies a finished save without erasing anything changed since it was sent.
export const adoptSavedPreset = (
  state: PresetDraftState,
  ticket: PresetDraftTicket,
  preset: Preset,
): PresetDraftState => {
  if (state.draftKey !== ticket.draftKey) {
    return state;
  }

  if (state.revision === ticket.revision) {
    return { ...state, original: preset, draft: toDraft(preset) };
  }

  // Newer edits stay. A new draft takes the ID so it is not created twice.
  return {
    ...state,
    original: preset,
    draft: state.draft.id === null ? { ...state.draft, id: preset.id } : state.draft,
  };
};
