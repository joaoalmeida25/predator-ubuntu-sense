import type { ReactElement } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import { useKeyboardEffects } from "../../hooks/use-keyboard-effects/use-keyboard-effects.hook";
import { KeyboardEffectsView } from "./keyboard-effects-view.component";

interface KeyboardEffectsProps {
  capability: Capability;
  zones: number[];
  effects: string[];
}

export const KeyboardEffects = ({
  capability,
  zones,
  effects,
}: KeyboardEffectsProps): ReactElement => {
  const { canWrite, pendingAction } = useControlCenter();
  const { draft, updateDraft, applyZone, applyEffect } = useKeyboardEffects();

  const hasZone = zones.includes(draft.zone);
  const hasEffect = effects.includes(draft.effect);
  const isDisabled = !canWrite || !capability.available;

  return (
    <KeyboardEffectsView
      capability={capability}
      zones={zones}
      effects={effects}
      draft={draft}
      isDisabled={isDisabled}
      hasZone={hasZone}
      hasEffect={hasEffect}
      isZonePending={pendingAction === "lighting:zone"}
      isEffectPending={pendingAction === "lighting:effect"}
      onChange={updateDraft}
      onApplyZone={() => { if (!isDisabled && hasZone) void applyZone(); }}
      onApplyEffect={() => { if (!isDisabled && hasEffect) void applyEffect(); }}
    />
  );
};
