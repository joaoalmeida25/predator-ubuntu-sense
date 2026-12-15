import type { HsvColor } from "../../utils/lighting-color.utils";

interface ColorSelection {
  color: string;
  hsv: HsvColor;
}

export interface ColorEdit extends ColorSelection {
  hexInput: string;
  beforeVivid?: ColorSelection;
}

export interface UseLightingColorEditorResult {
  color: string;
  hsv: HsvColor;
  hexInput: string;
  isHexInvalid: boolean;
  canVivid: boolean;
  canUndoVivid: boolean;
  onHexChange: (input: string) => void;
  onHexBlur: () => void;
  onHsvChange: (channel: keyof HsvColor, value: number) => void;
  onSwatch: (color: string) => void;
  onVivid: () => void;
}
