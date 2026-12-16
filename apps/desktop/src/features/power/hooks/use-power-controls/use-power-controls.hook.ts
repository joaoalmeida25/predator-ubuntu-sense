import { getUsbChargingLabel } from "../../../../shared/i18n/label.utils";
import { describeReadback } from "../../../../shared/utils/readback.utils";
import { setBatteryCalibration } from "../../../../shared/services/power/set-battery-calibration/set-battery-calibration.service";
import { useCallback, useEffect, useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { setBacklightTimeout } from "../../../../shared/services/power/set-backlight-timeout/set-backlight-timeout.service";
import { setBatteryLimiter } from "../../../../shared/services/power/set-battery-limiter/set-battery-limiter.service";
import { setBootSound } from "../../../../shared/services/power/set-boot-sound/set-boot-sound.service";
import { setLcdOverride } from "../../../../shared/services/power/set-lcd-override/set-lcd-override.service";
import { setUsbCharging } from "../../../../shared/services/power/set-usb-charging/set-usb-charging.service";
import type { ActionResult } from "../../../../shared/types/action-result.type";
import type {
  PowerSettingId,
  UsePowerControlsResult,
} from "./use-power-controls.types";

const settingServices: Record<
  PowerSettingId,
  (enabled: boolean) => Promise<ActionResult>
> = {
  batteryLimiter: setBatteryLimiter,
  bootSound: setBootSound,
  backlightTimeout: setBacklightTimeout,
  lcdOverride: setLcdOverride,
};

export const usePowerControls = (): UsePowerControlsResult => {
  const { runAction, snapshotState, canWrite, desktopPower, i18n, readLatest } = useControlCenter();
  const power = snapshotState.data?.power;
  const telemetry = snapshotState.data?.telemetry;
  const capabilities = snapshotState.data?.capabilities;
  const ready = canWrite && capabilities?.batteryCalibration.available === true &&
    power?.batteryCalibration === false && telemetry?.acConnected === true &&
    power.batteryLimiter === false;
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    if (!ready) setConfirmed(false);
  }, [ready]);

  const calibrate = async (running: boolean): Promise<void> => {
    if (!(running ? canWrite : desktopPower.canUseExplicitAction) || !capabilities?.batteryCalibration.available ||
        (running ? !ready || !confirmed : power?.batteryCalibration !== true)) return;
    setConfirmed(false);
    await runAction({
      key: "calibration",
      isHardwareWrite: true,
      action: () => setBatteryCalibration(running, running ? "start-battery-calibration" : null),
      describe: ({ message }) => ({ tone: "info", message }),
      confirm: ({ message }) => describeReadback({
        message, name: "power.calibration", requested: running,
        reported: readLatest()?.power.batteryCalibration,
        format: (value) => ({ key: value ? "power.calibration.running" : "power.calibration.idle" }),
      }),
    });
  };

  const setPowerSetting = useCallback(
    async (settingId: PowerSettingId, enabled: boolean): Promise<void> => {
      await runAction({
        key: `${settingId}:${enabled ? "on" : "off"}`,
        isHardwareWrite: true,
        action: () => settingServices[settingId](enabled),
        confirm: ({ message }) => describeReadback({
          message, name: `setting.${settingId}`, requested: enabled,
          reported: readLatest()?.power[settingId],
          format: (value) => ({ key: value ? "common.enabled" : "common.disabled" }),
        }),
        describe: ({ message }) => ({ tone: "info", message }),
      });
    },
    [runAction, readLatest],
  );

  const setUsbChargingLevel = useCallback(
    async (level: number): Promise<void> => {
      await runAction({
        key: `usbCharging:${level}`,
        isHardwareWrite: true,
        action: () => setUsbCharging(level),
        confirm: ({ message }) => describeReadback({
          message, name: "setting.usbCharging", requested: level,
          reported: readLatest()?.power.usbCharging,
          format: (value) => getUsbChargingLabel(i18n, value),
        }),
        describe: ({ message }) => ({ tone: "info", message }),
      });
    },
    [runAction, readLatest, i18n],
  );

  return { confirmed, setConfirmed, calibrate, setPowerSetting, setUsbChargingLevel };
};
