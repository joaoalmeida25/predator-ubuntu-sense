import { useCallback, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { setLightingEffect } from "../../../../shared/services/lighting/set-lighting-effect/set-lighting-effect.service";
import { setLightingZone } from "../../../../shared/services/lighting/set-lighting-zone/set-lighting-zone.service";
import {
  DEFAULT_DRAFT_BRIGHTNESS,
  DEFAULT_DRAFT_COLOR,
} from "../../../../shared/utils/color.utils";
import type {
  KeyboardEffectsDraft,
  UseKeyboardEffectsResult,
} from "./use-keyboard-effects.types";

export const useKeyboardEffects = (): UseKeyboardEffectsResult => {
  const { runAction } = useControlCenter();
  const [draft, setDraft] = useState<KeyboardEffectsDraft>({
    color: DEFAULT_DRAFT_COLOR,
    brightness: DEFAULT_DRAFT_BRIGHTNESS,
    zone: 1,
    effect: "breathing",
    speed: 5,
    direction: 1,
  });

  const updateDraft = useCallback(
    (change: Partial<KeyboardEffectsDraft>): void => {
      setDraft((current) => ({ ...current, ...change }));
    },
    [],
  );

  const applyZone = useCallback(async (): Promise<void> => {
    await runAction({
      key: "lighting:zone",
      isHardwareWrite: true,
      action: () =>
        setLightingZone(draft.zone, draft.color, draft.brightness),
      describe: (result) => ({ tone: "success", message: result.message }),
    });
  }, [draft, runAction]);

  const applyEffect = useCallback(async (): Promise<void> => {
    await runAction({
      key: "lighting:effect",
      isHardwareWrite: true,
      action: () =>
        setLightingEffect(
          draft.effect,
          draft.color,
          draft.brightness,
          draft.speed,
          draft.effect === "wave" ? draft.direction : 0,
        ),
      describe: (result) => ({ tone: "success", message: result.message }),
    });
  }, [draft, runAction]);

  return { draft, updateDraft, applyZone, applyEffect };
};
