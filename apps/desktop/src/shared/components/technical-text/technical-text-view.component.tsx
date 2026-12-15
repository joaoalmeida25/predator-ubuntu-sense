import type { ReactElement } from "react";

import styles from "./technical-text.module.css";
import type { TechnicalTextViewProps } from "./technical-text-view.types";

export const TechnicalTextView = ({
  i18n,
  message,
  showOriginal = false,
}: TechnicalTextViewProps): ReactElement => {
  const isOriginalShown =
    message.original !== null && (showOriginal || !message.isExact);

  return (
    <span className={styles.message}>
      {message.text}
      {isOriginalShown ? (
        <span className={styles.original}>
          {i18n.t("common.originalMessage")}: {message.original}
        </span>
      ) : null}
    </span>
  );
};
