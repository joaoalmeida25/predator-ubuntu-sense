import type { ReactElement, ReactNode } from "react";

import { ActionFeedbackView } from "../../../shared/components/action-feedback/action-feedback-view.component";
import { HardwareHoldView } from "../../../shared/components/hardware-hold/hardware-hold-view.component";
import { SessionNoticeView } from "../../../shared/components/session-notice/session-notice-view.component";
import { useControlCenter } from "../../../shared/context/control-center/control-center.context";
import { AppHeader } from "../app-header/app-header.component";
import { AppSidebar } from "../app-sidebar/app-sidebar.component";
import type { AppPageId } from "../../app.types";
import { AppLayoutView } from "./app-layout-view.component";
import { DesktopAuthorizationNoticeView } from "./desktop-authorization-notice-view.component";

interface AppLayoutProps {
  activePage: AppPageId;
  children: ReactNode;
  onPageChange: (pageId: AppPageId) => void;
}

export const AppLayout = ({
  activePage,
  children,
  onPageChange,
}: AppLayoutProps): ReactElement => {
  const {
    i18n,
    feedback,
    hardwareHold,
    desktopPower,
    session,
    dismissFeedback,
  } = useControlCenter();

  const showFeedback = feedback !== null && (
    feedback.tone === "error" || feedback.tone === "warning" ||
    !/^(?:profile:|fan:|lighting:(?:keyboard|lid|zone|effect)$)/.test(feedback.actionKey)
  );
  const showAuthorization = desktopPower.connecting || (!desktopPower.active && !desktopPower.busy);

  return (
    <AppLayoutView
      header={<AppHeader activePage={activePage} />}
      notice={
        hardwareHold !== null ? (
          <HardwareHoldView i18n={i18n} message={hardwareHold} />
        ) : session.notice || showFeedback || showAuthorization ? (
          <>
            {session.notice && (
              <SessionNoticeView
                i18n={i18n}
                message={session.notice}
                onDismiss={session.dismiss}
              />
            )}
            {showFeedback && feedback && (
              <ActionFeedbackView i18n={i18n} feedback={feedback} onDismiss={dismissFeedback} />
            )}
            {showAuthorization && (
              <DesktopAuthorizationNoticeView
                i18n={i18n}
                connecting={desktopPower.connecting}
                disabled={!desktopPower.canAuthorize}
                error={desktopPower.error}
                onAuthorize={() => void desktopPower.connect()}
              />
            )}
          </>
        ) : null
      }
      sidebar={<AppSidebar activePage={activePage} onPageChange={onPageChange} />}
    >
      {children}
    </AppLayoutView>
  );
};
