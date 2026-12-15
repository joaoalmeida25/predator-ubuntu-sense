import type { ReactElement } from "react";

import styles from "./detail-list.module.css";
import type { DetailListViewProps } from "./detail-list-view.types";

export const DetailListView = ({
  items,
  emptyMessage,
}: DetailListViewProps): ReactElement => {
  if (items.length === 0) {
    return <p className={styles.empty}>{emptyMessage ?? "Nothing reported."}</p>;
  }

  return (
    <dl className={styles.list}>
      {items.map((item) => (
        <div key={item.id} className={styles.row}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
};
