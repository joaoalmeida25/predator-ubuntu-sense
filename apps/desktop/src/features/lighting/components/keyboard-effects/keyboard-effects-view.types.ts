import type { Translator } from "../../../../shared/i18n/translator.utils";
import type {
  Capability,
  LightingEffectReceipt,
  LightingRequestReceipt,
} from "../../../../shared/types/control-snapshot.type";
import type { KeyboardEffectsDraft } from "../../hooks/use-keyboard-effects/use-keyboard-effects.types";
import type { UseLightingColorEditorResult } from "../../hooks/use-lighting-color-editor/use-lighting-color-editor.types";

export interface KeyboardEffectsViewProps {
  i18n: Translator;
  capability: Capability;
  zones: number[];
  effects: string[];
  draft: KeyboardEffectsDraft;
  colorEditor: UseLightingColorEditorResult;
  lastZone: LightingRequestReceipt | null;
  lastEffect: LightingEffectReceipt | null;
  isDisabled: boolean;
  hasZone: boolean;
  hasEffect: boolean;
  isZonePending: boolean;
  isEffectPending: boolean;
  onChange: (change: Partial<KeyboardEffectsDraft>) => void;
  onApplyZone: () => void;
  onApplyEffect: () => void;
}
