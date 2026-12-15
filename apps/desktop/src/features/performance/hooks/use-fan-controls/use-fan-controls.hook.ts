import { useCallback, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { setFanSpeeds } from "../../../../shared/services/fan/set-fan-speeds/set-fan-speeds.service";
import type { FanPair } from "../../../../shared/types/control-snapshot.type";
import type { UseFanControlsResult } from "./use-fan-controls.types";

export const useFanControls = (): UseFanControlsResult => {
  const { runAction } = useControlCenter();
  const [draft, setDraft] = useState<FanPair>({ cpu: 70, gpu: 70 });

  const updateDraft = useCallback((change: Partial<FanPair>): void => {
    setDraft((current) => ({ ...current, ...change }));
  }, []);

  const applyFanSpeeds = useCallback(async (): Promise<void> => {
    await runAction({
      key: "fan:manual",
      isHardwareWrite: true,
      action: () => setFanSpeeds(draft.cpu, draft.gpu),
      describe: (result) => ({ tone: "success", message: result.message }),
    });
  }, [draft, runAction]);

  return { draft, updateDraft, applyFanSpeeds };
};
