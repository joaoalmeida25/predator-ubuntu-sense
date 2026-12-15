import type { ReactElement } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { Capability, LightingHistory } from "../../../../shared/types/control-snapshot.type";
import { useKeyboardEffects } from "../../hooks/use-keyboard-effects/use-keyboard-effects.hook";
import { useLightingColorEditor } from "../../hooks/use-lighting-color-editor/use-lighting-color-editor.hook";
import { KeyboardEffectsView } from "./keyboard-effects-view.component";

interface KeyboardEffectsProps {
  capability: Capability;
  zones: number[];
  effects: string[];
  history: LightingHistory | undefined;
}

export const KeyboardEffects = ({
  capability,
  zones,
  effects,
  history,
}: KeyboardEffectsProps): ReactElement => {
  const { i18n, canWrite, pendingAction } = useControlCenter();
  const { draft, updateDraft, applyZone, applyEffect } = useKeyboardEffects(history);
  const colorEditor = useLightingColorEditor(draft.color, (color) => updateDraft({ color }));

  const hasZone = zones.includes(draft.zone);
  const hasEffect = effects.includes(draft.effect);
  const isDisabled = !canWrite || !capability.available;

  return (
    <KeyboardEffectsView
      i18n={i18n}
      capability={capability}
      zones={zones}
      effects={effects}
      draft={draft}
      colorEditor={colorEditor}
      lastZone={history?.zones[draft.zone - 1] ?? null}
      lastEffect={history?.effect ?? null}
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
