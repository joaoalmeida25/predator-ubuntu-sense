import { useCallback, useEffect, useRef, useState } from "react";
import {
  authorizeDesktopControls, authorizeDesktopControlsAtStartup,
} from "../../services/session/authorize-desktop-controls/authorize-desktop-controls.service";
import {
  onDesktopSessionClosed, readDesktopPower, type DesktopPower,
} from "../../services/session/read-desktop-power/read-desktop-power.service";
import { getErrorMessage } from "../../utils/error-message.utils";
import { createStartupAuthorization, desktopAuthorizationGates } from "./desktop-authorization.utils";

const closed: DesktopPower = { active: false, busy: false, watts: null };
const startup = createStartupAuthorization();

interface DesktopAuthorization {
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  canAuthorize: boolean;
  canWrite: boolean;
  canUseExplicitAction: boolean;
}

export const useDesktopPower = (): DesktopPower => {
  const [reading, setReading] = useState(closed);

  useEffect(() => {
    let disposed = false;
    let epoch = 0;
    let timer: number;
    let expiry: number;
    const clear = (): void => {
      epoch += 1;
      if (!disposed) setReading(closed);
    };
    const poll = async (): Promise<void> => {
      const ticket = epoch;
      try {
        const sample = await readDesktopPower();
        if (!disposed && ticket === epoch) {
          const watts = sample.watts;
          setReading({
            active: sample.active === true,
            busy: sample.busy === true,
            watts: sample.active === true && typeof watts === "number" &&
              Number.isFinite(watts) && watts >= 0 && watts <= 500 ? watts : null,
          });
          window.clearTimeout(expiry);
          expiry = window.setTimeout(clear, 2100);
        }
      } catch {
        clear();
      } finally {
        if (!disposed) timer = window.setTimeout(() => void poll(), 1000);
      }
    };
    // Subscribe before accepting a reading. An in-flight result cannot
    // restore a value after the native channel's close notification.
    const subscription = onDesktopSessionClosed(clear);
    void subscription.then(() => { if (!disposed) void poll(); }, clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      window.clearTimeout(expiry);
      document.removeEventListener("visibilitychange", clear);
      void subscription.then((remove) => remove(), () => {});
    };
  }, []);

  return reading;
};

export const useDesktopAuthorization = (
  reading: DesktopPower,
  snapshot: Parameters<typeof desktopAuthorizationGates>[0]["snapshot"],
  hardwareHold: string | null,
  pendingAction: string | null,
): DesktopAuthorization => {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const { canAuthorize, canWrite, canUseExplicitAction } = desktopAuthorizationGates({
    ...reading, snapshot, hardwareHold, pendingAction, connecting,
  });

  const request = useCallback(async (automatic: boolean): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    setConnecting(true);
    setError(null);
    try {
      if (automatic) {
        await authorizeDesktopControlsAtStartup();
      } else {
        await authorizeDesktopControls();
      }
    } catch (failure: unknown) {
      setError(getErrorMessage(failure));
    } finally {
      pending.current = false;
      setConnecting(false);
    }
  }, []);

  useEffect(() => {
    if (document.visibilityState !== "visible") startup.consume();
    document.addEventListener("visibilitychange", startup.consume);
    return () => document.removeEventListener("visibilitychange", startup.consume);
  }, []);

  useEffect(() => {
    if (startup.shouldRequest(snapshot, canAuthorize && document.visibilityState === "visible")) {
      void request(true);
    }
  }, [canAuthorize, request, snapshot]);

  const connect = async (): Promise<void> => {
    if (!canAuthorize || document.visibilityState !== "visible") return;
    startup.consume();
    await request(false);
  };

  return { connecting, error, connect, canAuthorize, canWrite, canUseExplicitAction };
};
