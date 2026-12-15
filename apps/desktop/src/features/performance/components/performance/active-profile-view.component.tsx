import type { ReactElement } from "react";

import type { PerformanceProfileTone } from "../../config/performance-profile-visuals.config";
import styles from "./performance.module.css";

interface ActiveProfileViewProps {
  title: string;
  tone: PerformanceProfileTone | null;
}

export const ActiveProfileView = ({
  title,
  tone,
}: ActiveProfileViewProps): ReactElement => {
  return (
    <div className={styles.activeSummary}>
      <span className={`${styles.activeDot} ${tone ? styles[tone] : ""}`} />
      <div>
        <strong>{title}</strong>
        <span>Active Profile</span>
      </div>
    </div>
  );
};
