import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { ControlSnapshot } from "../../../../shared/types/control-snapshot.type";
import { formatPercent } from "../../../../shared/utils/format.utils";
import { getUsbChargingLabel } from "../../../../shared/i18n/label.utils";
import { usePowerControls } from "../../hooks/use-power-controls/use-power-controls.hook";
import type { PowerSettingId } from "../../hooks/use-power-controls/use-power-controls.types";
import { PowerView } from "./power-view.component";

const powerSettings: readonly PowerSettingId[] = [
  "batteryLimiter", "bootSound", "backlightTimeout", "lcdOverride",
];

const usbChargingLevels = [0, 10, 20, 30];

export const Power = (): ReactElement => {
  const { i18n, canWrite, desktopPower, pendingAction } = useControlCenter();
  const { setPowerSetting, setUsbChargingLevel, confirmed, setConfirmed, calibrate } = usePowerControls();

  const renderContent = ({
    telemetry,
    power,
    capabilities,
  }: ControlSnapshot): ReactElement => (
    <PowerView
      i18n={i18n}
      calibration={{
        capability: capabilities.batteryCalibration,
        running: power.batteryCalibration,
        confirmed,
        isPending: pendingAction === "calibration",
        onConfirm: setConfirmed,
        onRequest: () => void calibrate(power.batteryCalibration === false),
        disabled: !(power.batteryCalibration === true ? desktopPower.canUseExplicitAction : canWrite) || power.batteryCalibration === null ||
          (power.batteryCalibration === false &&
            (power.batteryLimiter !== false || telemetry.acConnected !== true)),
      }}
      batteryMetric={{
        label: i18n.t("metric.battery"),
        value: formatPercent(i18n, telemetry.batteryPercent),
        percent: telemetry.batteryPercent,
        tone: "green",
      }}
      acLabel={i18n.t(telemetry.acConnected === null ? "common.notAvailable" : telemetry.acConnected ? "dashboard.acConnected" : "dashboard.acDisconnected")}
      settings={[
        ...powerSettings.map((id) => ({
          id,
          title: i18n.t(`setting.${id}`),
          description: i18n.t(`setting.${id}.description`),
          stateLabel: i18n.t(power[id] === null ? "common.notAvailable" : power[id] ? "common.enabled" : "common.disabled"),
          capability: capabilities[id],
          isDisabled: !canWrite || !capabilities[id].available,
          options: [true, false].map((enabled) => ({
            id: enabled ? "on" : "off",
            label: i18n.t(enabled ? "power.enable" : "power.disable"),
            isSelected: power[id] === enabled,
            isPending:
              pendingAction === `${id}:${enabled ? "on" : "off"}`,
          })),
          onSelect: (optionId: string) =>
            void setPowerSetting(id, optionId === "on"),
        })),
        {
          id: "usbCharging",
          title: i18n.t("setting.usbCharging"),
          description: i18n.t("setting.usbCharging.description"),
          stateLabel:
            power.usbCharging === null
              ? i18n.t("common.notAvailable")
              : getUsbChargingLabel(i18n, power.usbCharging),
          capability: capabilities.usbCharging,
          isDisabled: !canWrite,
          options: usbChargingLevels.map((level) => ({
            id: String(level),
            label: getUsbChargingLabel(i18n, level),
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
      title={i18n.t("nav.power")}
      description={i18n.t("power.description")}
    >
      <SnapshotGate>{renderContent}</SnapshotGate>
    </PageLayoutView>
  );
};
