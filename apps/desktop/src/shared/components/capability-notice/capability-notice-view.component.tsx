import type { ReactElement } from "react";

import { describeReason } from "../../i18n/technical-message.utils";
import { TechnicalTextView } from "../technical-text/technical-text-view.component";
import styles from "./capability-notice.module.css";
import type { CapabilityNoticeViewProps } from "./capability-notice-view.types";

export const CapabilityNoticeView = ({
  i18n,
  reason,
}: CapabilityNoticeViewProps): ReactElement => {
  return (
    <div className={styles.notice}>
      <strong>{i18n.t("common.unavailable")}</strong>
      <TechnicalTextView i18n={i18n} message={describeReason(i18n, reason)} />
    </div>
  );
};
