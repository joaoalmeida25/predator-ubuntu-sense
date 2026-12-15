import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { formatRpm } from "../../../../shared/utils/format.utils";
import { getCpuMetrics, getGpuMetrics } from "../../../../shared/utils/processor-metrics.utils";
import { getFanModeLabel } from "../../../../shared/i18n/label.utils";
import { getProfileVisual } from "../../config/performance-profile-visuals.config";
import { usePerformanceControls } from "../../hooks/use-performance-controls/use-performance-controls.hook";
import { FanControl } from "../fan-control/fan-control.component";
import { FanCurvePanel } from "../fan-curve/fan-curve.component";
import { ActiveProfileView } from "./active-profile-view.component";
import { PerformanceView } from "./performance-view.component";

export const Performance = (): ReactElement => {
  const { i18n, snapshotState, canWrite, pendingAction } = useControlCenter();
  const { changeProfile, changeFanMode } = usePerformanceControls();
  const reported = snapshotState.data?.performance;
  const activeProfile = reported?.profiles.find((profile) => profile.isCurrent);
  // The current ID is still shown when the system reports no choices for it.
  const activeId = activeProfile?.id ?? reported?.currentProfile ?? null;
  const activeVisual =
    activeId !== null
      ? getProfileVisual({
          id: activeId,
          label: activeProfile?.label ?? activeId,
          isCurrent: true,
        }, i18n)
      : null;

  return (
    <PageLayoutView
      title={i18n.t("nav.performance")}
      description={i18n.t("performance.description")}
      actions={
        <ActiveProfileView
          title={activeVisual?.title ?? i18n.t("common.notAvailable")}
          label={i18n.t("dashboard.activeProfile")}
          tone={activeVisual?.tone ?? null}
        />
      }
    >
      <SnapshotGate>
        {({ telemetry, performance, capabilities }) => (
          <PerformanceView
            i18n={i18n}
            profileCards={performance.profiles.map((profile) => ({
              profile,
              visual: getProfileVisual(profile, i18n),
              isUpdating: pendingAction === `profile:${profile.id}`,
            }))}
            profileCapability={capabilities.performanceProfile}
            isProfileDisabled={
              !canWrite || !capabilities.performanceProfile.available
            }
            cpuMetrics={getCpuMetrics(i18n, telemetry)}
            gpuMetrics={getGpuMetrics(i18n, telemetry)}
            fanItems={telemetry.fans.map((fan) => ({
              id: fan.id,
              label: fan.label,
              value: formatRpm(i18n, fan.rpm),
            }))}
            fanCapability={capabilities.fanMode}
            fanModeOptions={performance.fanModes.map((mode) => ({
              id: mode,
              label: getFanModeLabel(i18n, mode),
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
