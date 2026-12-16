import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";

import { useDesktopAuthorization, useDesktopPower } from "../../hooks/use-desktop-power/use-desktop-power.hook";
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
import { useTranslator } from "../../hooks/use-translator/use-translator.hook";
import type { Translator } from "../../i18n/translator.utils";
import { holdMessage } from "../../utils/write-preflight.utils";
import { DEFAULT_POLL_INTERVAL_SECONDS } from "../../utils/poll-interval.utils";

export interface ControlCenterValue
  extends UseControlSnapshotResult,
    UseControlActionResult,
    UsePreferencesResult {
  i18n: Translator;
  presets: UsePresetLibraryResult;
  session: SessionControls;
  desktopPower: ReturnType<typeof useDesktopPower> & ReturnType<typeof useDesktopAuthorization>;
  canWrite: boolean;
}

const ControlCenterContext = createContext<ControlCenterValue | null>(null);

export const ControlCenterProvider = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => {
  const preferences = usePreferences();
  const i18n = useTranslator(preferences.preferencesState.data?.language);
  const desktopPower = useDesktopPower();
  const snapshot = useControlSnapshot(
    desktopPower,
    preferences.preferencesState.data?.pollIntervalSeconds ??
      DEFAULT_POLL_INTERVAL_SECONDS,
  );
  const actions = useControlAction(snapshot.refresh);
  const session = useSession(actions.runAction);
  const presets = usePresetLibrary(actions.runAction);
  // Canonical text. Views translate it for display only.
  const hardwareHold = actions.hardwareHold ?? (snapshot.snapshotState.status === "success"
    ? holdMessage(snapshot.snapshotState.data.runtime)
    : snapshot.snapshotState.status === "error" ? "Hardware hold status unknown. Snapshot unavailable." : null);
  const authorization = useDesktopAuthorization(
    desktopPower, snapshot.snapshotState.status, hardwareHold, actions.pendingAction,
  );

  return (
    <ControlCenterContext.Provider
      value={{
        ...preferences,
        ...snapshot,
        ...actions,
        desktopPower: { ...desktopPower, ...authorization },
        i18n,
        hardwareHold,
        presets, session,
        canWrite: authorization.canWrite,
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
