import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { ControlSnapshot } from "../../../../shared/types/control-snapshot.type";
import {
  formatPercent,
  NOT_AVAILABLE,
} from "../../../../shared/utils/format.utils";
import { usePowerControls } from "../../hooks/use-power-controls/use-power-controls.hook";
import type { PowerSettingId } from "../../hooks/use-power-controls/use-power-controls.types";
import { PowerView } from "./power-view.component";

const powerSettings: {
  id: PowerSettingId;
  title: string;
  description: string;
}[] = [
  {
    id: "batteryLimiter",
    title: "Battery Limiter",
    description: "Limit battery charging to help preserve battery health.",
  },
  {
    id: "bootSound",
    title: "Boot Sound",
    description: "Play the firmware sound when the laptop starts.",
  },
  {
    id: "backlightTimeout",
    title: "Backlight Timeout",
    description: "Turn the keyboard backlight off when idle.",
  },
  {
    id: "lcdOverride",
    title: "LCD Override",
    description: "Firmware panel overdrive setting.",
  },
];

const usbChargingLevels = [0, 10, 20, 30];

const getUsbChargingLabel = (level: number): string => {
  return level === 0 ? "Off" : `Until ${level}%`;
};

const getStateLabel = (value: boolean | null): string => {
  if (value === null) {
    return NOT_AVAILABLE;
  }

  return value ? "Enabled" : "Disabled";
};

const getAcLabel = (acConnected: boolean | null): string => {
  if (acConnected === null) {
    return NOT_AVAILABLE;
  }

  return acConnected ? "Connected" : "Not connected";
};

export const Power = (): ReactElement => {
  const { canWrite, pendingAction } = useControlCenter();
  const { setPowerSetting, setUsbChargingLevel, confirmed, setConfirmed, calibrate } = usePowerControls();

  const renderContent = ({
    telemetry,
    power,
    capabilities,
  }: ControlSnapshot): ReactElement => (
    <PowerView
      calibration={{
        capability: capabilities.batteryCalibration,
        running: power.batteryCalibration,
        confirmed,
        onConfirm: setConfirmed,
        onRequest: () => void calibrate(power.batteryCalibration === false),
        disabled: !canWrite || power.batteryCalibration === null ||
          (power.batteryCalibration === false &&
            (power.batteryLimiter !== false || telemetry.acConnected !== true)),
      }}
      batteryMetric={{
        label: "Battery",
        value: formatPercent(telemetry.batteryPercent),
        percent: telemetry.batteryPercent,
        tone: "green",
      }}
      acLabel={getAcLabel(telemetry.acConnected)}
      settings={[
        ...powerSettings.map((setting) => ({
          ...setting,
          stateLabel: getStateLabel(power[setting.id]),
          capability: capabilities[setting.id],
          isDisabled: !canWrite || !capabilities[setting.id].available,
          options: [true, false].map((enabled) => ({
            id: enabled ? "on" : "off",
            label: enabled ? "Enable" : "Disable",
            isSelected: power[setting.id] === enabled,
            isPending:
              pendingAction === `${setting.id}:${enabled ? "on" : "off"}`,
          })),
          onSelect: (optionId: string) =>
            void setPowerSetting(setting.id, optionId === "on"),
        })),
        {
          id: "usbCharging",
          title: "USB Charging",
          description:
            "Charge USB devices while powered off, down to a battery level.",
          stateLabel:
            power.usbCharging === null
              ? NOT_AVAILABLE
              : getUsbChargingLabel(power.usbCharging),
          capability: capabilities.usbCharging,
          isDisabled: !canWrite,
          options: usbChargingLevels.map((level) => ({
            id: String(level),
            label: getUsbChargingLabel(level),
            isSelected: power.usbCharging === level,
            isPending: pendingAction === `usbCharging:${level}`,
          })),
          onSelect: (optionId: string) =>
            void setUsbChargingLevel(Number(optionId)),
        },
      ]}
    />
  );

  return (
    <PageLayoutView
      title="Power"
      description="Battery status and firmware power settings."
    >
      <SnapshotGate>{renderContent}</SnapshotGate>
    </PageLayoutView>
  );
};
