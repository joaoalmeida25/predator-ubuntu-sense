import type { ReactElement } from "react";

import styles from "./metric-ring.module.css";
import type { RingGaugeViewProps } from "./metric-ring-view.types";

const RING_RADIUS = 42;
const RING_STROKE = 9;

// Finite values are clamped to 0-100; anything else is treated as unknown.
export const normalizeRingPercent = (percent: number | null): number | null => {
  if (percent === null || !Number.isFinite(percent)) {
    return null;
  }

  return Math.max(0, Math.min(percent, 100));
};

export const RingGaugeView = ({
  value,
  percent,
  tone,
  size = "hero",
  ariaLabel,
}: RingGaugeViewProps): ReactElement => {
  const progress = normalizeRingPercent(percent);
  const sizeClass = size === "disk" ? styles.sizeDisk : styles.sizeHero;

  return (
    <div
      className={`${styles.ring} ${sizeClass} ${styles[tone]}`}
      role={ariaLabel || progress === null ? "img" : undefined}
      aria-label={ariaLabel ?? (progress === null ? value : undefined)}
      title={progress === null ? value : undefined}
    >
      <svg className={styles.svg} viewBox="0 0 100 100" aria-hidden="true">
        <circle
          className={styles.track}
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
        />
        {progress !== null && progress > 0 ? (
          <circle
            className={styles.arc}
            cx="50"
            cy="50"
            r={RING_RADIUS}
            fill="none"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${progress} ${100 - progress}`}
            transform="rotate(-90 50 50)"
          />
        ) : null}
      </svg>
      <span className={progress === null ? styles.valueUnknown : styles.value}>
        {progress === null ? "—" : value}
      </span>
    </div>
  );
};
