import type { ReactElement } from "react";

import { describeTechnical } from "../../i18n/technical-message.utils";
import controls from "../../styles/controls.module.css";
import { TechnicalTextView } from "../technical-text/technical-text-view.component";
import styles from "./snapshot-gate.module.css";
import type { SnapshotGateViewProps } from "./snapshot-gate-view.types";

export const SnapshotGateView = ({
  i18n,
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
            <strong>{i18n.t("snapshot.error")}</strong>
            <TechnicalTextView
              i18n={i18n}
              message={describeTechnical(i18n, error)}
            />
            {hasData ? <p>{i18n.t("snapshot.stale")}</p> : null}
          </div>
          <button
            type="button"
            className={controls.button}
            onClick={onRetry}
            disabled={isRefreshing}
          >
            {i18n.t(isRefreshing ? "common.retrying" : "common.retry")}
          </button>
        </div>
      ) : null}

      {!hasData && !error ? (
        <p className={styles.loading} role="status">
          {i18n.t("snapshot.loading")}
        </p>
      ) : null}

      {children}
    </>
  );
};
