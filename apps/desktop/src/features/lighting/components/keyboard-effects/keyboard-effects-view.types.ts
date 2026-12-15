import type { Translator } from "../../../../shared/i18n/translator.utils";
import type {
  Capability,
  LightingEffectReceipt,
  LightingRequestReceipt,
} from "../../../../shared/types/control-snapshot.type";
import type { KeyboardEffectsDraft } from "../../hooks/use-keyboard-effects/use-keyboard-effects.types";

export interface KeyboardEffectsViewProps {
  i18n: Translator;
  capability: Capability;
  zones: number[];
  effects: string[];
  draft: KeyboardEffectsDraft;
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
