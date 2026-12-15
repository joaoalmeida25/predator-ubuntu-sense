import type { ReactElement } from "react";

import { HOLD_BANNER_GUIDANCE } from "../../utils/write-preflight.utils";
import styles from "./hardware-hold.module.css";
import type { HardwareHoldViewProps } from "./hardware-hold-view.types";

export const HardwareHoldView = ({
  message,
}: HardwareHoldViewProps): ReactElement => {
  return (
    <div className={styles.banner} role="alert">
      <strong>Hardware controls are locked.</strong>
      <p>{HOLD_BANNER_GUIDANCE}</p>
      <p className={styles.detail}>{message}</p>
    </div>
  );
};
