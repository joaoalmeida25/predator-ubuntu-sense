import type { CSSProperties, ReactElement } from "react";

import styles from "./meter.module.css";
import type { MeterViewProps } from "./meter-view.types";

const getFillStyle = (percent: number): CSSProperties => {
  return { width: `${Math.max(0, Math.min(percent, 100))}%` };
};

export const MeterView = ({
  label,
  value,
  percent,
  tone,
}: MeterViewProps): ReactElement => {
  return (
    <div className={styles.meter}>
      <div className={styles.header}>
        <span>{label}</span>
        <strong className={percent === null ? styles.unknown : undefined}>
          {value}
        </strong>
      </div>
      {/* The value above already says the same in words. */}
      <div className={styles.track} aria-hidden="true">
        {percent !== null ? (
          <span
            className={`${styles.fill} ${styles[tone]}`}
            style={getFillStyle(percent)}
          />
        ) : null}
      </div>
    </div>
  );
};
