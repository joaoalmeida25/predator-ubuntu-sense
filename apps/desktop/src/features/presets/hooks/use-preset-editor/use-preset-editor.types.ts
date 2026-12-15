import type {
  Preset,
  PresetInput,
  PresetLighting,
} from "../../../../shared/types/preset.type";
import type { PresetDraftTicket } from "../../utils/preset-editor.utils";

export interface UsePresetEditorResult extends PresetDraftTicket {
  curve: PresetInput["fanCurve"];
  draft: PresetInput;
  original: Preset | null;
  startNew: () => void;
  edit: (preset: Preset) => void;
  adoptSaved: (ticket: PresetDraftTicket, preset: Preset) => void;
  discard: (presetId: string, ticket: PresetDraftTicket) => void;
  change: (change: Partial<PresetInput>) => void;
  setLighting: (entry: PresetLighting) => void;
  removeLighting: (deviceId: string) => void;
}
