import type { ReactElement } from "react";

import { DetailListView } from "../detail-list/detail-list-view.component";
import { MeterView } from "../meter/meter-view.component";
import styles from "./processor-metrics.module.css";
import type { ProcessorMetricsViewProps } from "./processor-metrics-view.types";

export const ProcessorMetricsView = ({
  metrics,
  emptyMessage,
}: ProcessorMetricsViewProps): ReactElement => {
  return (
    <div className={styles.metrics}>
      {metrics.meters.map((meter) => (
        <MeterView key={meter.label} {...meter} />
      ))}
      <DetailListView items={metrics.items} emptyMessage={emptyMessage} />
    </div>
  );
};
