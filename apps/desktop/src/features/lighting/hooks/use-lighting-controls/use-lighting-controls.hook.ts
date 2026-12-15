import { useCallback, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { probeLightingTarget } from "../../../../shared/services/lighting/probe-lighting-target/probe-lighting-target.service";
import { setLighting } from "../../../../shared/services/lighting/set-lighting/set-lighting.service";
import type {
  LightingDraft,
  UseLightingControlsResult,
} from "./use-lighting-controls.types";

export const useLightingControls = (): UseLightingControlsResult => {
  const { runAction } = useControlCenter();
  const [drafts, setDrafts] = useState<
    Partial<Record<string, LightingDraft>>
  >({});

  const updateDraft = useCallback(
    (deviceId: string, change: LightingDraft): void => {
      setDrafts((currentDrafts) => ({
        ...currentDrafts,
        [deviceId]: { ...currentDrafts[deviceId], ...change },
      }));
    },
    [],
  );

  const applyLighting = useCallback(
    async (
      deviceId: string,
      color: string,
      brightness: number,
    ): Promise<void> => {
      await runAction({
        key: `lighting:${deviceId}`,
        isHardwareWrite: true,
        action: () => setLighting(deviceId, color, brightness),
        describe: (result) => ({
        tone: "info",
        message: result.message,
        localized: { key: "lighting.accepted" },
      }),
      });
    },
    [runAction],
  );

  const probe = async (target: "lid" | "button"): Promise<void> => {
    await runAction({
      key: "lighting:probe:" + target,
      isHardwareWrite: true,
      action: () => probeLightingTarget(target),
      describe: ({ message }) => ({ tone: "success", message }),
    });
  };

  return { probe, drafts, updateDraft, applyLighting };
};
