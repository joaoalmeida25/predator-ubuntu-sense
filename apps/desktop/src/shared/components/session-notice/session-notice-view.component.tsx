import type { ReactElement } from "react";

import { describeTechnical } from "../../i18n/technical-message.utils";
import controls from "../../styles/controls.module.css";
import { TechnicalTextView } from "../technical-text/technical-text-view.component";
import styles from "./session-notice.module.css";
import type { SessionNoticeViewProps } from "./session-notice-view.types";

export const SessionNoticeView = ({
  i18n,
  message,
  onDismiss,
}: SessionNoticeViewProps): ReactElement => {
  return (
    <div className={styles.notice} role="status">
      <TechnicalTextView
        i18n={i18n}
        message={describeTechnical(i18n, message)}
      />
      <button type="button" className={controls.button} onClick={onDismiss}>
        {i18n.t("common.dismiss")}
      </button>
    </div>
  );
};
