import { isMutationUncertainMessage } from "../../utils/backend-error.utils.ts";
import { getErrorMessage } from "../../utils/error-message.utils.ts";
import type {
  ControlActionRequest,
  ControlActionState,
  RunControlAction,
} from "./use-control-action.types";

export interface ControlActionStore {
  getState: () => ControlActionState;
  subscribe: (listener: () => void) => () => void;
  runAction: RunControlAction;
  dismissFeedback: () => void;
}

export const createControlActionStore = (
  refreshSnapshot: () => Promise<void>,
): ControlActionStore => {
  const listeners = new Set<() => void>();
  let state: ControlActionState = {
    pendingAction: null,
    feedback: null,
    hardwareHold: null,
  };

  const update = (change: Partial<ControlActionState>): void => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  const holdHardware = (message: string): void => {
    update({ hardwareHold: state.hardwareHold ?? message });
  };

  // Only one action runs at a time. The snapshot is re-read after failures
  // too, because a rejected action may still have changed some state. That
  // read never releases a hardware hold.
  const runAction: RunControlAction = async <TResult>({
    key,
    isHardwareWrite,
    action,
    describe,
    findUncertainty,
    refreshAfter = true,
  }: ControlActionRequest<TResult>): Promise<TResult | null> => {
    if (
      state.pendingAction !== null ||
      (isHardwareWrite && state.hardwareHold !== null)
    ) {
      return null;
    }

    update({ pendingAction: key, feedback: null });

    try {
      const result = await action();
      const uncertainty = findUncertainty?.(result) ?? null;

      if (uncertainty !== null) {
        holdHardware(uncertainty);
      }

      update({ feedback: describe(result) });

      return result;
    } catch (error: unknown) {
      const message = getErrorMessage(error);

      if (isMutationUncertainMessage(message)) {
        holdHardware(message);
      }

      update({ feedback: { tone: "error", message } });

      return null;
    } finally {
      if (refreshAfter) {
        await refreshSnapshot();
      }

      update({ pendingAction: null });
    }
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    runAction,
    dismissFeedback: () => update({ feedback: null }),
  };
};
