import type { ReactElement } from "react";

import { describeTechnical } from "../../i18n/technical-message.utils";
import { TechnicalTextView } from "../technical-text/technical-text-view.component";
import styles from "./hardware-hold.module.css";
import type { HardwareHoldViewProps } from "./hardware-hold-view.types";

export const HardwareHoldView = ({
  i18n,
  message,
}: HardwareHoldViewProps): ReactElement => {
  return (
    <div className={styles.banner} role="alert">
      <strong>{i18n.t("hold.title")}</strong>
      <p>{i18n.t("hold.guidance")}</p>
      <div className={styles.detail}>
        <TechnicalTextView
          i18n={i18n}
          message={describeTechnical(i18n, message)}
          showOriginal
        />
      </div>
    </div>
  );
};
