import type { ReactElement } from "react";

import styles from "./metric-ring.module.css";
import type { MetricRingViewProps } from "./metric-ring-view.types";
import { RingGaugeView } from "./ring-gauge-view.component";

export const MetricRingView = ({
  label,
  value,
  detail,
  percent,
  tone,
  size = "hero",
}: MetricRingViewProps): ReactElement => {
  return (
    <div className={styles.metric}>
      <RingGaugeView value={value} percent={percent} tone={tone} size={size} />
      <strong>{label}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
};
