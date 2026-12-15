import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { UseLightingColorEditorResult } from "../../hooks/use-lighting-color-editor/use-lighting-color-editor.types";

export interface LightingDeviceCardProps {
  i18n: Translator;
  id: string;
  isProbePending: boolean;
  probeOnly: boolean;
  probeCapability: Capability | null;
  onProbe: () => void;
  label: string;
  isSupported: boolean;
  unavailableReason: string | null;
  lastColor: string | null;
  lastBrightnessLabel: string;
  draftColor: string;
  draftBrightness: number;
  isDisabled: boolean;
  isPending: boolean;
  onColorChange: (color: string) => void;
  onBrightnessChange: (brightness: number) => void;
  onApply: () => void;
}

export interface LightingDeviceCardViewProps
  extends Omit<LightingDeviceCardProps, "draftColor" | "onColorChange"> {
  colorEditor: UseLightingColorEditorResult;
}
