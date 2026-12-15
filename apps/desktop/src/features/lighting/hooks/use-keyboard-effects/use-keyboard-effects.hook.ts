import { useCallback, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { setLightingEffect } from "../../../../shared/services/lighting/set-lighting-effect/set-lighting-effect.service";
import { setLightingZone } from "../../../../shared/services/lighting/set-lighting-zone/set-lighting-zone.service";
import type { LightingHistory } from "../../../../shared/types/control-snapshot.type";
import {
  DEFAULT_DRAFT_BRIGHTNESS,
  DEFAULT_DRAFT_COLOR,
  toHexColor,
} from "../../../../shared/utils/color.utils";
import type {
  KeyboardEffectsDraft,
  UseKeyboardEffectsResult,
} from "./use-keyboard-effects.types";

export const useKeyboardEffects = (history?: LightingHistory): UseKeyboardEffectsResult => {
  const { runAction } = useControlCenter();
  const [editedDraft, setDraft] = useState<KeyboardEffectsDraft | null>(null);
  const zoneIndex = history?.zones.findIndex((request) => request !== null) ?? -1;
  const initialRequest = history?.effect ?? history?.zones[zoneIndex] ?? history?.keyboard;
  const draft = editedDraft ?? {
    color: toHexColor(initialRequest?.color ?? null) ?? DEFAULT_DRAFT_COLOR,
    brightness: initialRequest?.brightness ?? DEFAULT_DRAFT_BRIGHTNESS,
    zone: zoneIndex < 0 ? 1 : zoneIndex + 1,
    effect: history?.effect?.effect ?? "breathing",
    speed: history?.effect?.speed ?? 5,
    direction: history?.effect?.direction === 2 ? 2 : 1,
  };

  const updateDraft = useCallback(
    (change: Partial<KeyboardEffectsDraft>): void => {
      setDraft((current) => ({ ...(current ?? draft), ...change }));
    },
    [draft],
  );

  const applyZone = useCallback(async (): Promise<void> => {
    await runAction({
      key: "lighting:zone",
      isHardwareWrite: true,
      action: () =>
        setLightingZone(draft.zone, draft.color, draft.brightness),
      describe: (result) => ({
        tone: "info",
        message: result.message,
        localized: { key: "lighting.accepted" },
      }),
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
      describe: (result) => ({
        tone: "info",
        message: result.message,
        localized: { key: "lighting.accepted" },
      }),
    });
  }, [draft, runAction]);

  return { draft, updateDraft, applyZone, applyEffect };
};
