import type { ReactElement } from "react";

import styles from "./capability-notice.module.css";
import type { CapabilityNoticeViewProps } from "./capability-notice-view.types";

export const CapabilityNoticeView = ({
  reason,
}: CapabilityNoticeViewProps): ReactElement => {
  return (
    <p className={styles.notice}>
      <strong>Unavailable.</strong>{" "}
      {reason ?? "This feature is not supported on this system."}
    </p>
  );
};
