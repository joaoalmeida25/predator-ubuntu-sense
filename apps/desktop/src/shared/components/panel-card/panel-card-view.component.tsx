import type { ReactElement } from "react";

import styles from "./panel-card.module.css";
import type { PanelCardViewProps } from "./panel-card-view.types";

export const PanelCardView = ({
  title,
  label,
  icon,
  isBoxed = false,
  children,
}: PanelCardViewProps): ReactElement => {
  return (
    <article className={isBoxed ? `${styles.card} ${styles.boxed}` : styles.card}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          {icon ? (
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <h2>{title}</h2>
        </div>
        {label ? <span title={label}>{label}</span> : null}
      </div>
      {children}
    </article>
  );
};
