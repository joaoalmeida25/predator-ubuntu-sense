import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { ProcessorMetricsView } from "../../../../shared/components/processor-metrics/processor-metrics-view.component";
import { OptionGroupView } from "../../../../shared/components/option-group/option-group-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import { PerformanceProfileCard } from "../performance-profile-card/performance-profile-card.component";
import styles from "./performance.module.css";
import type { PerformanceViewProps } from "./performance-view.types";

export const PerformanceView = ({
  i18n,
  profileCards,
  profileCapability,
  isProfileDisabled,
  cpuMetrics,
  gpuMetrics,
  fanItems,
  fanCapability,
  fanModeOptions,
  isFanModeDisabled,
  fanControls,
  onProfileChange,
  onFanModeChange,
}: PerformanceViewProps): ReactElement => {
  return (
    <>
      {!profileCapability.available ? (
        <CapabilityNoticeView i18n={i18n} reason={profileCapability.reason} />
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
              ariaLabel={i18n.t(
                card.isUpdating ? "performance.applying" : card.profile.isCurrent
                  ? "performance.active" : "performance.apply",
                { profile: card.visual.title },
              )}
              onProfileChange={onProfileChange}
            />
          ))}
        </div>
      ) : (
        <p className={styles.empty}>{i18n.t("performance.noProfiles")}</p>
      )}

      <div className={styles.supportGrid}>
        <PanelCardView title={i18n.t("dashboard.cpu")}>
          <ProcessorMetricsView
            metrics={cpuMetrics}
            emptyMessage={i18n.t("common.notReported")}
            tone="purple"
          />
        </PanelCardView>
        <PanelCardView title={i18n.t("dashboard.gpu")}>
          <ProcessorMetricsView
            metrics={gpuMetrics}
            emptyMessage={i18n.t("common.notReported")}
            tone="cyan"
          />
        </PanelCardView>

        <PanelCardView title={i18n.t("performance.cooling")}>
          <DetailListView items={fanItems} emptyMessage={i18n.t("dashboard.noFans")} />
          {fanCapability.available && fanModeOptions.length > 0 ? (
            <OptionGroupView
              ariaLabel={i18n.t("setting.fanMode")}
              pendingLabel={i18n.t("common.applying")}
              options={fanModeOptions}
              isDisabled={isFanModeDisabled}
              onSelect={onFanModeChange}
            />
          ) : (
            <CapabilityNoticeView i18n={i18n}
              reason={fanCapability.reason}
            />
          )}
          {fanControls}
        </PanelCardView>
      </div>
    </>
  );
};
