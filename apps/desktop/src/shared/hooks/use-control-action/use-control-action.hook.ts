import { useState, useSyncExternalStore } from "react";

import { recordValidationEvent } from "../../utils/diagnostic-invoke.utils";
import { createControlActionStore } from "./control-action.utils";
import type { UseControlActionResult } from "./use-control-action.types";

export const useControlAction = (
  refreshSnapshot: () => Promise<void>,
): UseControlActionResult => {
  const [store] = useState(() => createControlActionStore(refreshSnapshot, recordValidationEvent));
  const state = useSyncExternalStore(store.subscribe, store.getState);

  return {
    ...state,
    runAction: store.runAction,
    dismissFeedback: store.dismissFeedback,
  };
};
