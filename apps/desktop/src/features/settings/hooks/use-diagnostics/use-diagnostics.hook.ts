import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { getRecoveryPlan } from "../../../../shared/services/diagnostics/get-recovery-plan/get-recovery-plan.service";
import { getDisplayStatus } from "../../../../shared/services/diagnostics/get-display-status/get-display-status.service";
import { getHotkeyStatus } from "../../../../shared/services/diagnostics/get-hotkey-status/get-hotkey-status.service";
import { observeModeKey } from "../../../../shared/services/diagnostics/observe-mode-key/observe-mode-key.service";
import type { RecoveryPlan } from "../../../../shared/types/control-snapshot.type";
import { useCallback, useEffect, useRef, useState } from "react";

import { getAppVersion } from "../../../../shared/services/app-info/get-app-version/get-app-version.service";
import { getDriverStatus } from "../../../../shared/services/driver-runtime/get-driver-status/get-driver-status.service";
import { getSystemStatus } from "../../../../shared/services/system-status/get-system-status/get-system-status.service";
import type { AsyncState } from "../../../../shared/types/async-state.type";
import { getErrorMessage } from "../../../../shared/utils/error-message.utils";
import { writeClipboardText } from "../../services/write-clipboard-text/write-clipboard-text.service";
import type {
  CopyStatus,
  RawStatusData,
  UseDiagnosticsResult,
} from "./use-diagnostics.types";

export const useDiagnostics = (): UseDiagnosticsResult => {
  const { runAction, hardwareHold } = useControlCenter();
  const generation = useRef(0);
  const [recovery, setRecovery] = useState<AsyncState<RecoveryPlan>>({
    status: "idle", data: null, error: null,
  });
  const observe = async (): Promise<void> => {
    await runAction({
      key: "observeModeKey",
      isHardwareWrite: false,
      action: observeModeKey,
      describe: (seen) => ({
        tone: "success",
        message: seen ? "Mode key report observed. No action taken." : "No matching report in three seconds.",
        localized: { key: seen ? "settings.observed" : "settings.notObserved" },
      }),
    });
  };
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [rawStatusState, setRawStatusState] = useState<
    AsyncState<RawStatusData>
  >({
    status: "idle",
    data: null,
    error: null,
  });

  const reloadRawStatus = useCallback(async (): Promise<void> => {
    const ticket = ++generation.current;
    setRecovery({ status: "loading", data: null, error: null });
    void getRecoveryPlan().then((data) => {
      if (ticket === generation.current) setRecovery({ status: "success", data, error: null });
    }, (error: unknown) => {
      if (ticket === generation.current) setRecovery({ status: "error", data: null, error: getErrorMessage(error) });
    });
    setRawStatusState((currentState) => ({
      status: "loading",
      data: currentState.data,
      error: null,
    }));

    try {
      const [systemStatus, driverStatus, hotkey, display] = await Promise.all([
        getSystemStatus(),
        getDriverStatus(),
        getHotkeyStatus(),
        getDisplayStatus(),
      ]);
      if (ticket !== generation.current) return;
      setRawStatusState({
        status: "success",
        data: { systemStatus, driverStatus, hotkey, display },
        error: null,
      });
    } catch (error: unknown) {
      if (ticket !== generation.current) return;
      setRawStatusState((currentState) => ({
        status: "error",
        data: currentState.data,
        error: getErrorMessage(error),
      }));
    }
  }, []);

  const copyReport = useCallback(async (report: string): Promise<void> => {
    try {
      await writeClipboardText(report);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }, []);

  useEffect(() => {
    void reloadRawStatus();
    // The version is optional; it is reported as unavailable if this fails.
    getAppVersion().then(setAppVersion, () => setAppVersion(null));
  }, [reloadRawStatus, hardwareHold]);

  return {
    recovery, observe,
    rawStatusState,
    appVersion,
    copyStatus,
    copyReport,
    reloadRawStatus,
  };
};
