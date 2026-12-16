import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { getFanModeLabel } from "../../../../shared/i18n/label.utils";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import type {
  ControlSnapshot,
  RuntimeState,
} from "../../../../shared/types/control-snapshot.type";
import { getFanDisplayLabel } from "../../../../shared/utils/fan-label.utils";
import {
  formatBytes,
  formatPercent,
  formatRpm,
  formatText,
  getRatioPercent,
} from "../../../../shared/utils/format.utils";
import {
  getCpuMetrics,
  getGpuMetrics,
} from "../../../../shared/utils/processor-metrics.utils";
import { getProfileLabel } from "../../../../shared/utils/profile-label.utils";
import { getStorageSummary } from "../../utils/storage-summary.utils";
import { DashboardView } from "./dashboard-view.component";
import type { DashboardViewProps } from "./dashboard-view.types";

const formatAcState = (i18n: Translator, value: boolean | null): string => {
  if (value === null) {
    return i18n.t("common.notAvailable");
  }

  return i18n.t(value ? "dashboard.acConnected" : "dashboard.acDisconnected");
};

const formatSenseInterface = (
  i18n: Translator,
  runtime: RuntimeState,
): string => {
  if (runtime.predatorSenseAvailable && runtime.nitroSenseAvailable) {
    return i18n.t("dashboard.conflict");
  }

  if (runtime.predatorSenseAvailable) {
    return "PredatorSense";
  }

  return runtime.nitroSenseAvailable
    ? "NitroSense"
    : i18n.t("dashboard.missing");
};

const toViewProps = (
  i18n: Translator,
  snapshot: ControlSnapshot,
): DashboardViewProps => {
  const { system, telemetry, performance, runtime } = snapshot;
  const memoryPercent = getRatioPercent(
    system.memoryUsedBytes,
    system.memoryTotalBytes,
  );
  const currentProfile = performance.profiles.find(
    (profile) => profile.isCurrent,
  );
  const currentProfileId = currentProfile?.id ?? performance.currentProfile;

  return {
    i18n,
    deviceName: system.model ?? i18n.t("shell.modelUnknown"),
    deviceSpecs: [
      {
        label: i18n.t("dashboard.cpu"),
        value: formatText(i18n, system.cpuModel),
      },
      {
        label: i18n.t("dashboard.gpu"),
        value: formatText(i18n, system.gpuModel),
      },
      {
        label: i18n.t("dashboard.system"),
        value: formatText(i18n, system.osVersion),
      },
      {
        label: i18n.t("dashboard.kernel"),
        value: formatText(i18n, system.kernel),
      },
      {
        label: i18n.t("dashboard.bios"),
        value: formatText(i18n, system.biosVersion),
      },
    ],
    cpu: getCpuMetrics(i18n, telemetry),
    gpu: getGpuMetrics(i18n, telemetry),
    memory: {
      label: i18n.t("metric.load"),
      value: formatPercent(i18n, memoryPercent),
      percent: memoryPercent,
      tone: "cyan",
    },
    memoryItems: [
      {
        id: "memoryUsed",
        label: i18n.t("dashboard.usedMemory"),
        value: formatBytes(i18n, system.memoryUsedBytes),
      },
      {
        id: "memoryTotal",
        label: i18n.t("dashboard.totalMemory"),
        value: formatBytes(i18n, system.memoryTotalBytes),
      },
    ],
    battery: {
      label: i18n.t("metric.battery"),
      value: formatPercent(i18n, telemetry.batteryPercent),
      percent: telemetry.batteryPercent,
      tone: "green",
    },
    powerItems: [
      {
        id: "ac",
        label: i18n.t("dashboard.ac"),
        value: formatAcState(i18n, telemetry.acConnected),
      },
      {
        id: "profile",
        label: i18n.t("dashboard.activeProfile"),
        value: formatText(
          i18n,
          currentProfileId !== null
            ? getProfileLabel(currentProfileId, currentProfile?.label, i18n)
            : null,
        ),
      },
      {
        id: "fanMode",
        label: i18n.t("setting.fanMode"),
        value: formatText(
          i18n,
          performance.fanMode !== null
            ? getFanModeLabel(i18n, performance.fanMode)
            : null,
        ),
      },
    ],
    fanItems: telemetry.fans.map((fan) => ({
      id: fan.id,
      label: getFanDisplayLabel(system.model, fan),
      value: formatRpm(i18n, fan.rpm),
    })),
    runtimeItems: [
      {
        id: "linuwu",
        label: i18n.t("dashboard.linuwu"),
        value: i18n.t(
          runtime.linuwuLoaded ? "dashboard.loaded" : "dashboard.notLoaded",
        ),
        tone: runtime.linuwuLoaded ? "ok" : "warning",
      },
      {
        id: "platformProfile",
        label: i18n.t("dashboard.platformProfile"),
        value: i18n.t(
          runtime.platformProfileAvailable
            ? "common.available"
            : "dashboard.missing",
        ),
        tone: runtime.platformProfileAvailable ? "ok" : "warning",
      },
      {
        id: "senseInterface",
        label: i18n.t("dashboard.senseInterface"),
        value: formatSenseInterface(i18n, runtime),
        tone:
          runtime.predatorSenseAvailable !== runtime.nitroSenseAvailable
            ? "ok"
            : "warning",
      },
    ],
    storage: getStorageSummary(i18n, system),
  };
};

export const Dashboard = (): ReactElement => {
  const { i18n } = useControlCenter();

  return (
    <PageLayoutView
      title={i18n.t("nav.dashboard")}
      description={i18n.t("dashboard.description")}
    >
      <SnapshotGate>
        {(snapshot) => <DashboardView {...toViewProps(i18n, snapshot)} />}
      </SnapshotGate>
    </PageLayoutView>
  );
};
