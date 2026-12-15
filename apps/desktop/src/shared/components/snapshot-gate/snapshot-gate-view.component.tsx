import type { ReactElement } from "react";

import controls from "../../styles/controls.module.css";
import styles from "./snapshot-gate.module.css";
import type { SnapshotGateViewProps } from "./snapshot-gate-view.types";

export const SnapshotGateView = ({
  children,
  error,
  hasData,
  isRefreshing,
  onRetry,
}: SnapshotGateViewProps): ReactElement => {
  return (
    <>
      {error ? (
        <div className={styles.error} role="alert">
          <div>
            <strong>Unable to read the system state</strong>
            <p>{error}</p>
            {hasData ? (
              <p>
                Showing the last known values. Controls stay disabled until a
                read succeeds.
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className={controls.button}
            onClick={onRetry}
            disabled={isRefreshing}
          >
            {isRefreshing ? "Retrying…" : "Retry"}
          </button>
        </div>
      ) : null}

      {!hasData && !error ? (
        <p className={styles.loading} role="status">
          Reading system state…
        </p>
      ) : null}

      {children}
    </>
  );
};
