import type { ReactElement } from "react";

import { DetailListView } from "../detail-list/detail-list-view.component";
import { MetricRingView } from "../metric-ring/metric-ring-view.component";
import styles from "./processor-metrics.module.css";
import type { ProcessorMetricsViewProps } from "./processor-metrics-view.types";

// The meters are [temperature, load]. Load becomes the ring and the
// temperature joins the readings, so no value is shown twice.
export const ProcessorMetricsView = ({
  metrics,
  emptyMessage,
  tone = "purple",
}: ProcessorMetricsViewProps): ReactElement => {
  const [temperature, load] = metrics.meters;
  const readings = [
    ...(temperature
      ? [
          {
            id: "temperature",
            label: temperature.label,
            value: temperature.value,
          },
        ]
      : []),
    ...metrics.items,
  ];

  return (
    <div className={styles.metrics}>
      {load ? (
        <MetricRingView
          label={load.label}
          value={load.value}
          percent={load.percent}
          tone={tone}
        />
      ) : null}
      <div className={styles.readings}>
        <DetailListView items={readings} emptyMessage={emptyMessage} />
      </div>
    </div>
  );
};
