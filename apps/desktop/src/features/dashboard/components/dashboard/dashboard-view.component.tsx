import type { ReactElement } from "react";

import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { MetricRingView } from "../../../../shared/components/metric-ring/metric-ring-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import { DeviceOverviewCard } from "../device-overview-card/device-overview-card.component";
import styles from "./dashboard.module.css";
import type { DashboardViewProps } from "./dashboard-view.types";

export const DashboardView = ({
  deviceName,
  deviceSubtitle,
  deviceSpecs,
  metrics,
  powerItems,
  fanItems,
  runtimeItems,
}: DashboardViewProps): ReactElement => {
  return (
    <div className={styles.grid}>
      <DeviceOverviewCard
        name={deviceName}
        model={deviceSubtitle}
        specs={deviceSpecs}
      />

      <PanelCardView title="Telemetry" label="Read only">
        <div className={styles.metricGrid}>
          {metrics.map((metric) => (
            <MetricRingView key={metric.label} {...metric} />
          ))}
        </div>
      </PanelCardView>

      <div className={styles.column}>
        <PanelCardView title="Power & Performance">
          <DetailListView items={powerItems} />
        </PanelCardView>
        <PanelCardView title="Cooling">
          <DetailListView items={fanItems} emptyMessage="No fans reported." />
        </PanelCardView>
        <PanelCardView title="Runtime">
          <DetailListView items={runtimeItems} />
        </PanelCardView>
      </div>
    </div>
  );
};
