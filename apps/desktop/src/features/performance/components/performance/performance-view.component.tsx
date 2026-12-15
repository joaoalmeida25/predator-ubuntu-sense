import type { CSSProperties, ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { MetricRingView } from "../../../../shared/components/metric-ring/metric-ring-view.component";
import { OptionGroupView } from "../../../../shared/components/option-group/option-group-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import { PerformanceProfileCard } from "../performance-profile-card/performance-profile-card.component";
import styles from "./performance.module.css";
import type { PerformanceViewProps } from "./performance-view.types";

const getProgressStyle = (percent: number | null): CSSProperties => {
  return {
    "--progress": `${Math.max(0, Math.min(percent ?? 0, 100))}%`,
  } as CSSProperties;
};

export const PerformanceView = ({
  profileCards,
  profileCapability,
  isProfileDisabled,
  loadMetrics,
  thermalImageUrl,
  temperatures,
  fanItems,
  fanCapability,
  fanModeOptions,
  isFanModeDisabled,
  fanControls,
  fanCurve,
  onProfileChange,
  onFanModeChange,
}: PerformanceViewProps): ReactElement => {
  return (
    <>
      {!profileCapability.available ? (
        <CapabilityNoticeView reason={profileCapability.reason} />
      ) : null}

      {profileCards.length > 0 ? (
        <div className={styles.profileGrid}>
          {profileCards.map((card) => (
            <PerformanceProfileCard
              key={card.profile.id}
              profile={card.profile}
              visual={card.visual}
              isUpdating={card.isUpdating}
              isDisabled={isProfileDisabled}
              isUnavailable={!profileCapability.available}
              onProfileChange={onProfileChange}
            />
          ))}
        </div>
      ) : (
        <p className={styles.empty}>No performance profiles reported.</p>
      )}

      <div className={styles.supportGrid}>
        <PanelCardView title="System Load">
          <div className={styles.loadGrid}>
            {loadMetrics.map((metric) => (
              <MetricRingView key={metric.label} {...metric} />
            ))}
          </div>
        </PanelCardView>

        <PanelCardView title="Thermal Overview">
          <img className={styles.thermalImage} src={thermalImageUrl} alt="" />
          {temperatures.map((temperature) => (
            <div key={temperature.id} className={styles.thermalRow}>
              <div>
                <strong>{temperature.label}</strong>
                <span>{temperature.value}</span>
              </div>
              <div className={styles.thermalTrack}>
                <span style={getProgressStyle(temperature.percent)} />
              </div>
            </div>
          ))}
        </PanelCardView>

        <PanelCardView title="Fan & Cooling">
          <DetailListView items={fanItems} emptyMessage="No fans reported." />
          {fanCapability.available && fanModeOptions.length > 0 ? (
            <OptionGroupView
              ariaLabel="Fan mode"
              options={fanModeOptions}
              isDisabled={isFanModeDisabled}
              onSelect={onFanModeChange}
            />
          ) : (
            <CapabilityNoticeView
              reason={fanCapability.reason ?? "Fan mode control is not supported."}
            />
          )}
          {fanControls}
        </PanelCardView>
      </div>

      {fanCurve}
    </>
  );
};
