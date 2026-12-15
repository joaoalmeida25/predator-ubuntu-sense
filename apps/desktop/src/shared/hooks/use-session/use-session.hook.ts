import { useCallback, useEffect, useRef, useState } from "react";

import { getSessionStatus } from "../../services/session/get-session-status/get-session-status.service";
import { setLoginLaunch } from "../../services/session/set-login-launch/set-login-launch.service";
import { saveSessionReview } from "../../services/session/save-session-review/save-session-review.service";
import type { SessionStatus } from "../../types/session.type";
import { getErrorMessage } from "../../utils/error-message.utils";
import type { RunControlAction } from "../use-control-action/use-control-action.types";
import type { SessionControls } from "./use-session.types";

export const useSession = (runAction: RunControlAction): SessionControls => {
  const [state, setState] = useState<SessionControls["state"]>({
    status: "loading", data: null, error: null,
  });
  const [dismissed, setDismissed] = useState(0);
  const generation = useRef(0);
  const writing = useRef(false);
  const reload = useCallback(async (): Promise<void> => {
    if (writing.current) return;
    const ticket = ++generation.current;
    try {
      const data = await getSessionStatus();
      if (ticket === generation.current) setState({ status: "success", data, error: null });
    } catch (error: unknown) {
      if (ticket === generation.current) setState({ status: "error", data: null, error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (!state.data?.watching) return;
    const timer = window.setTimeout(() => void reload(), 2000);
    return () => window.clearTimeout(timer);
  }, [state, reload]);

  const update = (request: () => Promise<SessionStatus>): void => {
    void runAction({
      key: "session", isHardwareWrite: false, refreshAfter: false,
      action: async () => {
        ++generation.current;
        writing.current = true;
        try {
          const data = await request();
          setState({ status: "success", data, error: null });
          return data;
        } catch (error: unknown) {
          setState({ status: "error", data: null, error: getErrorMessage(error) });
          throw error;
        } finally {
          writing.current = false;
        }
      },
      describe: (data) => data.error
        ? { tone: "error", message: data.error }
        : { tone: "success", message: "Session preferences saved. No hardware changes." },
    });
  };

  return {
    state, reload,
    notice: state.data && state.data.sequence > dismissed ? state.data.notice : null,
    dismiss: () => setDismissed(state.data?.sequence ?? 0),
    launch: (enabled) => update(() => setLoginLaunch(enabled)),
    approve: (review) => {
      const expected = state.data?.review;
      if (expected) update(() => saveSessionReview(review, expected));
    },
  };
};
