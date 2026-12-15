import type { ReactElement } from "react";

import styles from "./app-header.module.css";
import type { AppHeaderViewProps } from "./app-header-view.types";

export const AppHeaderView = ({
  pageTitle,
  profileLabel,
  statusLabel,
  isStatusHealthy,
  osLabel,
}: AppHeaderViewProps): ReactElement => {
  return (
    <header className={styles.header}>
      <div className={styles.breadcrumb}>
        <span>Predator Ubuntu Sense</span>
        <strong>{pageTitle}</strong>
      </div>

      <div className={styles.statusArea} aria-label="Application status">
        <span className={styles.modeChip}>
          <i className={styles.modeIndicator} />
          {profileLabel}
        </span>
        <span className={styles.runtimeChip}>
          <i
            className={
              isStatusHealthy
                ? styles.runtimeIndicator
                : styles.runtimeIndicatorInactive
            }
          />
          {statusLabel}
        </span>
        <span className={styles.osChip}>{osLabel}</span>
      </div>
    </header>
  );
};
