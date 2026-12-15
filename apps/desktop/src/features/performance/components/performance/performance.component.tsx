import type { ReactElement } from "react";

import thermalImageUrl from "../../../../assets/device/thermal-underside.webp";
import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import {
  formatPercent,
  formatRpm,
  formatTemperature,
} from "../../../../shared/utils/format.utils";
import { getProfileLabel } from "../../../../shared/utils/profile-label.utils";
import { getProfileVisual } from "../../config/performance-profile-visuals.config";
import { usePerformanceControls } from "../../hooks/use-performance-controls/use-performance-controls.hook";
import { FanControl } from "../fan-control/fan-control.component";
import { FanCurvePanel } from "../fan-curve/fan-curve.component";
import { ActiveProfileView } from "./active-profile-view.component";
import { PerformanceView } from "./performance-view.component";

export const Performance = (): ReactElement => {
  const { snapshotState, canWrite, pendingAction } = useControlCenter();
  const { changeProfile, changeFanMode } = usePerformanceControls();
  const reported = snapshotState.data?.performance;
  const activeProfile = reported?.profiles.find((profile) => profile.isCurrent);
  // The current ID is still shown when the system reports no choices for it.
  const activeId = activeProfile?.id ?? reported?.currentProfile ?? null;
  const activeVisual =
    activeId !== null
      ? getProfileVisual({
          id: activeId,
          label: getProfileLabel(activeId, activeProfile?.label),
          isCurrent: true,
        })
      : null;

  return (
    <PageLayoutView
      title="Performance"
      description="Keep AC connected. Quiet and Eco request Auto fans before switching profiles."
      actions={
        <ActiveProfileView
          title={activeVisual?.title ?? "Not available"}
          tone={activeVisual?.tone ?? null}
        />
      }
    >
      <SnapshotGate>
        {({ telemetry, performance, capabilities }) => (
          <PerformanceView
            profileCards={performance.profiles.map((profile) => ({
              profile,
              visual: getProfileVisual(profile),
              isUpdating: pendingAction === `profile:${profile.id}`,
            }))}
            profileCapability={capabilities.performanceProfile}
            isProfileDisabled={
              !canWrite || !capabilities.performanceProfile.available
            }
            loadMetrics={[
              {
                label: "CPU",
                value: formatPercent(telemetry.cpuUsagePercent),
                percent: telemetry.cpuUsagePercent,
                tone: "blue",
              },
              {
                label: "GPU",
                value: formatPercent(telemetry.gpuUsagePercent),
                percent: telemetry.gpuUsagePercent,
                tone: "green",
              },
            ]}
            thermalImageUrl={thermalImageUrl}
            temperatures={[
              {
                id: "cpu",
                label: "CPU",
                value: formatTemperature(telemetry.cpuTemperatureC),
                percent: telemetry.cpuTemperatureC,
              },
              {
                id: "gpu",
                label: "GPU",
                value: formatTemperature(telemetry.gpuTemperatureC),
                percent: telemetry.gpuTemperatureC,
              },
            ]}
            fanItems={telemetry.fans.map((fan) => ({
              id: fan.id,
              label: fan.label,
              value: formatRpm(fan.rpm),
            }))}
            fanCapability={capabilities.fanMode}
            fanModeOptions={performance.fanModes.map((mode) => ({
              id: mode,
              label: mode,
              isSelected: mode === performance.fanMode,
              isPending: pendingAction === `fan:${mode}`,
            }))}
            isFanModeDisabled={!canWrite}
            fanControls={
              <FanControl
                capability={capabilities.fanManual}
                reported={performance.fanSpeed}
              />
            }
            fanCurve={<FanCurvePanel capability={capabilities.fanCurve} />}
            onProfileChange={(profile) => void changeProfile(profile)}
            onFanModeChange={(mode) => void changeFanMode(mode)}
          />
        )}
      </SnapshotGate>
    </PageLayoutView>
  );
};
