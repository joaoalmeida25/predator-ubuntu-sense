import { useCallback, useEffect, useRef, useState } from "react";

import { getControlSnapshot } from "../../services/control/get-control-snapshot/get-control-snapshot.service";
import type { DesktopPower } from "../../services/session/read-desktop-power/read-desktop-power.service";
import type { AsyncState } from "../../types/async-state.type";
import type { ControlSnapshot } from "../../types/control-snapshot.type";
import { createCoalescedReader } from "../../utils/coalesced-reader.utils";
import { getErrorMessage } from "../../utils/error-message.utils";
import { clampPollInterval } from "../../utils/poll-interval.utils";
import { normalizeSnapshot } from "../../utils/snapshot-normalize.utils";
import type { UseControlSnapshotResult } from "./use-control-snapshot.types";

const loadSnapshot = async (): Promise<ControlSnapshot> => {
  return normalizeSnapshot(await getControlSnapshot());
};

export const useControlSnapshot = (
  desktopPower: DesktopPower,
  pollIntervalSeconds: number,
): UseControlSnapshotResult => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [snapshotState, setSnapshotState] = useState<
    AsyncState<ControlSnapshot>
  >({
    status: "loading",
    data: null,
    error: null,
  });
  const latest = useRef<ControlSnapshot | null>(null);

  // Background reads never switch back to "loading", so controls do not flash.
  // Reads never overlap, and a superseded response is discarded.
  const [reader] = useState(() =>
    createCoalescedReader(loadSnapshot, (outcome) => {
      latest.current = outcome.isSuccess ? outcome.data : null;
      setSnapshotState((currentState) =>
        outcome.isSuccess
          ? { status: "success", data: outcome.data, error: null }
          : {
              status: "error",
              data: currentState.data,
              error: getErrorMessage(outcome.error),
            },
      );
    }),
  );

  // Used after a write, so it must not reuse a read that started before it.
  const refresh = useCallback((): Promise<void> => reader.readFresh(), [reader]);

  const refreshManually = useCallback(async (): Promise<void> => {
    setIsRefreshing(true);
    await reader.read();
    setIsRefreshing(false);
  }, [reader]);

  const readLatest = useCallback(
    (): ControlSnapshot | null => latest.current,
    [],
  );

  useEffect(() => {
    let isCancelled = false;
    let timeoutId: number | undefined;
    const delay = clampPollInterval(pollIntervalSeconds) * 1000;

    // The next read is scheduled only after the previous one settles.
    const poll = async (): Promise<void> => {
      await reader.read();

      if (!isCancelled) {
        timeoutId = window.setTimeout(() => void poll(), delay);
      }
    };

    void poll();

    return () => {
      isCancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [pollIntervalSeconds, reader]);

  const data = snapshotState.data;
  const display = data ? {
    ...snapshotState,
    data: {
      ...data,
      telemetry: {
        ...data.telemetry,
        desktopPowerStatus: desktopPower.busy ? "busy" as const :
          desktopPower.active ? "active" as const : "closed" as const,
        cpuPowerWatts: desktopPower.watts ??
          (snapshotState.status === "success" ? data.telemetry.cpuPowerWatts : null),
      },
    },
  } : snapshotState;
  return { snapshotState: display, isRefreshing, refresh, refreshManually, readLatest };
};
