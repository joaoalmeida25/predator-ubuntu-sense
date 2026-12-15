import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import type {
  ControlSnapshot,
  RuntimeState,
} from "../../../../shared/types/control-snapshot.type";
import {
  formatBytes,
  formatPercent,
  formatRpm,
  formatTemperature,
  formatText,
  getRatioPercent,
  NOT_AVAILABLE,
} from "../../../../shared/utils/format.utils";
import { getProfileLabel } from "../../../../shared/utils/profile-label.utils";
import { DashboardView } from "./dashboard-view.component";
import type { DashboardViewProps } from "./dashboard-view.types";

const formatYesNo = (value: boolean | null): string => {
  if (value === null) {
    return NOT_AVAILABLE;
  }

  return value ? "Yes" : "No";
};

const formatSenseInterface = (runtime: RuntimeState): string => {
  if (runtime.predatorSenseAvailable && runtime.nitroSenseAvailable) {
    return "Conflict";
  }

  if (runtime.predatorSenseAvailable) {
    return "PredatorSense";
  }

  return runtime.nitroSenseAvailable ? "NitroSense" : "Missing";
};

const toViewProps = (snapshot: ControlSnapshot): DashboardViewProps => {
  const { system, telemetry, performance, runtime } = snapshot;
  const memoryPercent = getRatioPercent(
    system.memoryUsedBytes,
    system.memoryTotalBytes,
  );
  const storageUsedBytes =
    system.storageTotalBytes !== null && system.storageAvailableBytes !== null
      ? system.storageTotalBytes - system.storageAvailableBytes
      : null;
  const storagePercent = getRatioPercent(
    storageUsedBytes,
    system.storageTotalBytes,
  );
  const currentProfile = performance.profiles.find(
    (profile) => profile.isCurrent,
  );
  const currentProfileId = currentProfile?.id ?? performance.currentProfile;

  return {
    deviceName: system.model ?? "Model not available",
    deviceSubtitle: system.osVersion ?? "OS not available",
    deviceSpecs: [
      { label: "OS", value: formatText(system.osVersion) },
      { label: "Kernel", value: formatText(system.kernel) },
      { label: "BIOS", value: formatText(system.biosVersion) },
      { label: "CPU", value: formatText(system.cpuModel) },
      { label: "GPU", value: formatText(system.gpuModel) },
      { label: "RAM", value: formatBytes(system.memoryTotalBytes) },
      { label: "Storage", value: formatBytes(system.storageTotalBytes) },
    ],
    metrics: [
      {
        label: "CPU Temp",
        value: formatTemperature(telemetry.cpuTemperatureC),
        percent: telemetry.cpuTemperatureC,
        tone: "purple",
      },
      {
        label: "GPU Temp",
        value: formatTemperature(telemetry.gpuTemperatureC),
        percent: telemetry.gpuTemperatureC,
        tone: "cyan",
      },
      {
        label: "CPU Load",
        value: formatPercent(telemetry.cpuUsagePercent),
        percent: telemetry.cpuUsagePercent,
        tone: "blue",
      },
      {
        label: "GPU Load",
        value: formatPercent(telemetry.gpuUsagePercent),
        percent: telemetry.gpuUsagePercent,
        tone: "green",
      },
      {
        label: "Memory",
        value: formatPercent(memoryPercent),
        detail:
          system.memoryUsedBytes !== null
            ? `${formatBytes(system.memoryUsedBytes)} used`
            : undefined,
        percent: memoryPercent,
        tone: "purple",
      },
      {
        label: "Storage",
        value: formatPercent(storagePercent),
        detail:
          system.storageAvailableBytes !== null
            ? `${formatBytes(system.storageAvailableBytes)} free`
            : undefined,
        percent: storagePercent,
        tone: "orange",
      },
    ],
    powerItems: [
      {
        id: "profile",
        label: "Performance profile",
        value: formatText(
          currentProfileId !== null
            ? getProfileLabel(currentProfileId, currentProfile?.label)
            : null,
        ),
      },
      {
        id: "fanMode",
        label: "Fan mode",
        value: formatText(performance.fanMode),
      },
      {
        id: "battery",
        label: "Battery",
        value: formatPercent(telemetry.batteryPercent),
      },
      {
        id: "ac",
        label: "AC connected",
        value: formatYesNo(telemetry.acConnected),
      },
    ],
    fanItems: telemetry.fans.map((fan) => ({
      id: fan.id,
      label: fan.label,
      value: formatRpm(fan.rpm),
    })),
    runtimeItems: [
      {
        id: "linuwu",
        label: "Linuwu module",
        value: runtime.linuwuLoaded ? "Loaded" : "Not loaded",
      },
      {
        id: "platformProfile",
        label: "Platform profile",
        value: runtime.platformProfileAvailable ? "Available" : "Missing",
      },
      {
        id: "senseInterface",
        label: "Sense interface",
        value: formatSenseInterface(runtime),
      },
    ],
  };
};

export const Dashboard = (): ReactElement => {
  return (
    <PageLayoutView
      title="Overview"
      description="System information and live read-only telemetry."
    >
      <SnapshotGate>
        {(snapshot) => <DashboardView {...toViewProps(snapshot)} />}
      </SnapshotGate>
    </PageLayoutView>
  );
};
