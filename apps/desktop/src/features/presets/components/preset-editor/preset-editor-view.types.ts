import type { Translator } from "../../../../shared/i18n/translator.utils";
export interface PresetSelectOption {
  value: string;
  label: string;
  isDisabled: boolean;
}

export interface PresetSelectField {
  id: string;
  label: string;
  value: string;
  options: PresetSelectOption[];
  onChange: (value: string) => void;
}

export interface PresetLightingRow {
  deviceId: string;
  label: string;
  note: string | null;
  isIncluded: boolean;
  canToggle: boolean;
  color: string;
  brightness: number;
  onIncludedChange: (isIncluded: boolean) => void;
  onColorChange: (color: string) => void;
  onBrightnessChange: (brightness: number) => void;
}

export interface PresetEditorViewProps {
  i18n: Translator;
  isExisting: boolean;
  name: string;
  selectFields: PresetSelectField[];
  curveSummary: string | null;
  sliders: {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
  }[];
  lightingRows: PresetLightingRow[];
  validationMessage: string | null;
  isSaving: boolean;
  isBusy: boolean;
  isSaveBlocked: boolean;
  onNameChange: (name: string) => void;
  onSave: () => void;
  onStartNew: () => void;
}
