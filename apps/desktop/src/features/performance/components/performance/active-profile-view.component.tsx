import type { ReactElement } from "react";

import type { PerformanceProfileTone } from "../../config/performance-profile-visuals.config";
import styles from "./performance.module.css";

interface ActiveProfileViewProps {
  title: string;
  label: string;
  tone: PerformanceProfileTone | null;
}

export const ActiveProfileView = ({
  title,
  label,
  tone,
}: ActiveProfileViewProps): ReactElement => {
  return (
    <div className={styles.activeSummary}>
      <span className={`${styles.activeDot} ${tone ? styles[tone] : ""}`} />
      <div>
        <strong>{title}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
};
