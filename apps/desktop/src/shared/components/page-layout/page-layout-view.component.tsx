import type { ReactElement } from "react";

import styles from "./page-layout.module.css";
import type { PageLayoutViewProps } from "./page-layout-view.types";

export const PageLayoutView = ({
  title,
  description,
  actions,
  children,
}: PageLayoutViewProps): ReactElement => {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.description}>{description}</p>
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
};
