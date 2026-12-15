import type { ReactElement } from "react";

import controls from "../../styles/controls.module.css";
import styles from "./action-feedback.module.css";
import type { ActionFeedbackViewProps } from "./action-feedback-view.types";

export const ActionFeedbackView = ({
  isPending,
  feedback,
  onDismiss,
}: ActionFeedbackViewProps): ReactElement => {
  const visibleFeedback = isPending ? null : feedback;

  // Both live regions stay mounted so screen readers announce new messages.
  return (
    <div className={styles.region}>
      <div role="status">
        {isPending ? <div className={styles.toast}>Applying…</div> : null}
        {visibleFeedback?.tone === "success" ? (
          <div className={`${styles.toast} ${styles.success}`}>
            <span>{visibleFeedback.message}</span>
            <button type="button" className={controls.button} onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
      <div role="alert">
        {visibleFeedback?.tone === "error" ? (
          <div className={`${styles.toast} ${styles.error}`}>
            <span>{visibleFeedback.message}</span>
            <button type="button" className={controls.button} onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
