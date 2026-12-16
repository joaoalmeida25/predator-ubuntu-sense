import type { ReactElement } from "react";

import { TechnicalTextView } from "../../../shared/components/technical-text/technical-text-view.component";
import { describeTechnical } from "../../../shared/i18n/technical-message.utils";
import controls from "../../../shared/styles/controls.module.css";
import styles from "./app-layout.module.css";
import type { DesktopAuthorizationNoticeViewProps } from "./desktop-authorization-notice-view.types";

export const DesktopAuthorizationNoticeView = ({
  i18n,
  connecting,
  disabled,
  error,
  onAuthorize,
}: DesktopAuthorizationNoticeViewProps): ReactElement => (
  <div className={styles.authorizationNotice}>
    <div role="status">
      {i18n.t(connecting ? "settings.controlsWaiting" : "settings.controlsClosed")}
      {error && (
        <div>
          <TechnicalTextView i18n={i18n} message={describeTechnical(i18n, error)} />
        </div>
      )}
    </div>
    <button type="button" className={controls.button} disabled={disabled} onClick={onAuthorize}>
      {i18n.t("settings.authorizeControls")}
    </button>
  </div>
);
