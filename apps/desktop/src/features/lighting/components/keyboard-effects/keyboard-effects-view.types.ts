import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { KeyboardEffectsDraft } from "../../hooks/use-keyboard-effects/use-keyboard-effects.types";

export interface KeyboardEffectsViewProps {
  capability: Capability;
  zones: number[];
  effects: string[];
  draft: KeyboardEffectsDraft;
  isDisabled: boolean;
  hasZone: boolean;
  hasEffect: boolean;
  isZonePending: boolean;
  isEffectPending: boolean;
  onChange: (change: Partial<KeyboardEffectsDraft>) => void;
  onApplyZone: () => void;
  onApplyEffect: () => void;
}
