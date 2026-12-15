import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";

import { useSession } from "../../hooks/use-session/use-session.hook";
import type { SessionControls } from "../../hooks/use-session/use-session.types";
import { useControlAction } from "../../hooks/use-control-action/use-control-action.hook";
import type { UseControlActionResult } from "../../hooks/use-control-action/use-control-action.types";
import { useControlSnapshot } from "../../hooks/use-control-snapshot/use-control-snapshot.hook";
import type { UseControlSnapshotResult } from "../../hooks/use-control-snapshot/use-control-snapshot.types";
import { usePreferences } from "../../hooks/use-preferences/use-preferences.hook";
import type { UsePreferencesResult } from "../../hooks/use-preferences/use-preferences.types";
import { usePresetLibrary } from "../../hooks/use-preset-library/use-preset-library.hook";
import type { UsePresetLibraryResult } from "../../hooks/use-preset-library/use-preset-library.types";
import { holdMessage } from "../../utils/write-preflight.utils";
import { DEFAULT_POLL_INTERVAL_SECONDS } from "../../utils/poll-interval.utils";

export interface ControlCenterValue
  extends UseControlSnapshotResult,
    UseControlActionResult,
    UsePreferencesResult {
  presets: UsePresetLibraryResult;
  session: SessionControls;
  canWrite: boolean;
}

const ControlCenterContext = createContext<ControlCenterValue | null>(null);

export const ControlCenterProvider = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => {
  const preferences = usePreferences();
  const snapshot = useControlSnapshot(
    preferences.preferencesState.data?.pollIntervalSeconds ??
      DEFAULT_POLL_INTERVAL_SECONDS,
  );
  const actions = useControlAction(snapshot.refresh);
  const session = useSession(actions.runAction);
  const presets = usePresetLibrary(actions.runAction);
  const hardwareHold = actions.hardwareHold ?? (snapshot.snapshotState.status === "success"
    ? holdMessage(snapshot.snapshotState.data.runtime)
    : snapshot.snapshotState.status === "error" ? "Hardware hold status unknown. Snapshot unavailable." : null);

  return (
    <ControlCenterContext.Provider
      value={{
        ...preferences,
        ...snapshot,
        ...actions,
        hardwareHold,
        presets, session,
        // Stale data is shown, but never used as the basis for a write.
        canWrite:
          snapshot.snapshotState.status === "success" &&
          actions.pendingAction === null &&
          hardwareHold === null,
      }}
    >
      {children}
    </ControlCenterContext.Provider>
  );
};

export const useControlCenter = (): ControlCenterValue => {
  const value = useContext(ControlCenterContext);

  if (!value) {
    throw new Error("useControlCenter requires ControlCenterProvider");
  }

  return value;
};
