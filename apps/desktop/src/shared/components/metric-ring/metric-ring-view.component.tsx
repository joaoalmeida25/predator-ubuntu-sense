import type { CSSProperties, ReactElement } from "react";

import styles from "./metric-ring.module.css";
import type { MetricRingViewProps } from "./metric-ring-view.types";

const getProgressStyle = (percent: number | null): CSSProperties => {
  return {
    "--metric-progress": `${Math.max(0, Math.min(percent ?? 0, 100))}%`,
  } as CSSProperties;
};

export const MetricRingView = ({
  label,
  value,
  detail,
  percent,
  tone,
}: MetricRingViewProps): ReactElement => {
  const isKnown = percent !== null;

  return (
    <div className={styles.metric}>
      <div
        className={`${styles.ring} ${styles[tone]}`}
        style={getProgressStyle(percent)}
      >
        <span className={isKnown ? styles.value : styles.valueUnknown}>
          {value}
        </span>
      </div>
      <strong>{label}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
};
