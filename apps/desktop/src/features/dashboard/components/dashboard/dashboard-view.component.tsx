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
    <div className={styles.grid}>
      <div className={styles.device}>
        <DeviceOverviewCard
          title={i18n.t("dashboard.device")}
          name={deviceName}
          specs={deviceSpecs}
        />
      </div>

      <PanelCardView title={i18n.t("dashboard.cpu")}>
        <ProcessorMetricsView metrics={cpu} emptyMessage={emptyMessage} />
      </PanelCardView>

      <PanelCardView title={i18n.t("dashboard.gpu")}>
        <ProcessorMetricsView metrics={gpu} emptyMessage={emptyMessage} />
      </PanelCardView>

      <PanelCardView title={i18n.t("dashboard.energy")}>
        <MeterView {...battery} />
        <DetailListView items={powerItems} emptyMessage={emptyMessage} />
        <DetailListView
          items={fanItems}
          emptyMessage={i18n.t("dashboard.noFans")}
        />
      </PanelCardView>

      <div className={styles.storage}>
        <StorageCardView
          title={i18n.t("storage.title")}
          emptyVolumesMessage={i18n.t("storage.noVolumes")}
          summary={storage}
        />
      </div>

      <div className={styles.column}>
        <PanelCardView title={i18n.t("metric.memory")}>
          <MeterView {...memory} />
          <DetailListView items={memoryItems} emptyMessage={emptyMessage} />
        </PanelCardView>
        <PanelCardView title={i18n.t("dashboard.runtime")}>
          <DetailListView items={runtimeItems} emptyMessage={emptyMessage} />
        </PanelCardView>
      </div>
    </div>
  );
};
