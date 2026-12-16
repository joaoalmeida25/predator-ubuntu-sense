import type { ReactElement } from "react";

import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { MeterView } from "../../../../shared/components/meter/meter-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import { ProcessorMetricsView } from "../../../../shared/components/processor-metrics/processor-metrics-view.component";
import { DeviceOverviewCard } from "../device-overview-card/device-overview-card.component";
import { StorageCardView } from "../storage-card/storage-card-view.component";
import styles from "./dashboard.module.css";
import type { DashboardViewProps } from "./dashboard-view.types";

export const DashboardView = ({
  i18n,
  deviceName,
  deviceSpecs,
  cpu,
  gpu,
  memory,
  memoryItems,
  battery,
  powerItems,
  fanItems,
  runtimeItems,
  storage,
}: DashboardViewProps): ReactElement => {
  const emptyMessage = i18n.t("common.notReported");

  return (
    <div className={styles.layout}>
      <div className={styles.hero}>
        <DeviceOverviewCard
          title={i18n.t("dashboard.device")}
          name={deviceName}
          specs={deviceSpecs}
        />
      </div>

      <div className={styles.main}>
        <div className={styles.processors}>
          <PanelCardView title={i18n.t("dashboard.cpu")}>
            <ProcessorMetricsView
              metrics={cpu}
              emptyMessage={emptyMessage}
              tone="purple"
            />
          </PanelCardView>

          <PanelCardView title={i18n.t("dashboard.gpu")}>
            <ProcessorMetricsView
              metrics={gpu}
              emptyMessage={emptyMessage}
              tone="cyan"
            />
          </PanelCardView>
        </div>

        <div className={styles.secondary}>
          <PanelCardView title={i18n.t("metric.memory")}>
            <MeterView {...memory} />
            <DetailListView items={memoryItems} emptyMessage={emptyMessage} />
          </PanelCardView>

          <PanelCardView title={i18n.t("dashboard.energy")}>
            <MeterView {...battery} />
            <DetailListView items={powerItems} emptyMessage={emptyMessage} />
            <DetailListView
              items={fanItems}
              emptyMessage={i18n.t("dashboard.noFans")}
            />
          </PanelCardView>

          <PanelCardView title={i18n.t("dashboard.runtime")}>
            <DetailListView items={runtimeItems} emptyMessage={emptyMessage} />
          </PanelCardView>
        </div>

        <StorageCardView
          i18n={i18n}
          title={i18n.t("storage.title")}
          summary={storage}
        />
      </div>
    </div>
  );
};
