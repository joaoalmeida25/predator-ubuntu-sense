import type { ReactElement } from "react";

import { describeFeedback } from "../../i18n/feedback-text.utils";
import controls from "../../styles/controls.module.css";
import { TechnicalTextView } from "../technical-text/technical-text-view.component";
import styles from "./action-feedback.module.css";
import type { ActionFeedbackViewProps } from "./action-feedback-view.types";

export const ActionFeedbackView = ({
  i18n,
  feedback,
  onDismiss,
}: ActionFeedbackViewProps): ReactElement => {
  const isUrgent = feedback.tone === "error" || feedback.tone === "warning";
  return (
    <div className={`${styles.notice} ${styles[feedback.tone]}`} role={isUrgent ? "alert" : "status"}>
      <TechnicalTextView
        i18n={i18n}
        message={describeFeedback(i18n, feedback)}
      />
      <button type="button" className={controls.button} onClick={onDismiss}>
        {i18n.t("common.dismiss")}
      </button>
    </div>
  );
};
