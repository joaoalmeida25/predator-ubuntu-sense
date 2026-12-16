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
          {fanItems.length > 0 ? (
            <ul className={styles.fans}>
              {fanItems.map((fan) => (
                <li key={fan.id} className={styles.fan}>
                  <span className={styles.fanIcon} aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="1.8" />
                      <path d="M12 10.2C12 6 10.5 3.5 8.2 4.2 6 5 6.6 8 9 9.6" />
                      <path d="M13.8 12c4.200 0 6.700-1.500 6-3.800-.8-2.200-3.800-1.600-5.400.8" />
                      <path d="M12 13.8c0 4.200 1.500 6.700 3.800 6 2.200-.8 1.600-3.800-.8-5.400" />
                      <path d="M10.200 12c-4.200 0-6.700 1.500-6 3.800.8 2.200 3.800 1.600 5.400-.8" />
                    </svg>
                  </span>
                  <span className={styles.fanText}>
                    <span>{fan.label}</span>
                    <strong>{fan.value}</strong>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <DetailListView items={fanItems} emptyMessage={i18n.t("dashboard.noFans")} />
          )}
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
