import type { ReactElement } from "react";

import styles from "./app-layout.module.css";
import type { AppLayoutViewProps } from "./app-layout-view.types";

export const AppLayoutView = ({
  children,
  feedback,
  header,
  notice,
  sidebar,
}: AppLayoutViewProps): ReactElement => {
  return (
    <main className={styles.shell}>
      {sidebar}
      <div className={styles.workspace}>
        {header}
        {notice}
        <div
          className={`${styles.content} ${notice ? styles.contentWithNotice : ""}`}
        >
          {children}
        </div>
      </div>
      {feedback}
    </main>
  );
};
