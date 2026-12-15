import { useCallback } from "react";

import { confirmProfile } from "../../../../shared/utils/write-preflight.utils";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { setFanMode } from "../../../../shared/services/fan/set-fan-mode/set-fan-mode.service";
import { setPerformanceProfile } from "../../../../shared/services/performance/set-performance-profile/set-performance-profile.service";
import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { UsePerformanceControlsResult } from "./use-performance-controls.types";

export const usePerformanceControls = (): UsePerformanceControlsResult => {
  const { runAction, canWrite, snapshotState } = useControlCenter();

  const changeProfile = useCallback(
    async (profile: PerformanceProfile): Promise<void> => {
      const current = snapshotState.data;
      if (!canWrite || !current?.capabilities.performanceProfile.available ||
          !current.performance.profiles.some((choice) => choice.id === profile.id)) return;
      const confirmation = confirmProfile(profile.id, (message) => window.confirm(message));
      if (!confirmation) return;
      await runAction({
        key: `profile:${profile.id}`,
        isHardwareWrite: true,
        action: () => setPerformanceProfile(profile.id, confirmation),
        describe: (output) => ({
          tone: "success",
          message: output.trim() || `${profile.label} profile applied.`,
        }),
      });
    },
    [runAction, canWrite, snapshotState],
  );

  const changeFanMode = useCallback(
    async (mode: string): Promise<void> => {
      await runAction({
        key: `fan:${mode}`,
        isHardwareWrite: true,
        action: () => setFanMode(mode),
        describe: (result) => ({ tone: "success", message: result.message }),
      });
    },
    [runAction],
  );

  return { changeProfile, changeFanMode };
};
