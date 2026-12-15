import type { ReactElement, ReactNode } from "react";

import controls from "../../../shared/styles/controls.module.css";
import { ActionFeedbackView } from "../../../shared/components/action-feedback/action-feedback-view.component";
import { HardwareHoldView } from "../../../shared/components/hardware-hold/hardware-hold-view.component";
import { useControlCenter } from "../../../shared/context/control-center/control-center.context";
import { AppHeader } from "../app-header/app-header.component";
import { AppSidebar } from "../app-sidebar/app-sidebar.component";
import type { AppPageId } from "../../app.types";
import { AppLayoutView } from "./app-layout-view.component";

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
  const { pendingAction, feedback, hardwareHold, session, dismissFeedback } =
    useControlCenter();

  return (
    <AppLayoutView
      header={<AppHeader activePage={activePage} />}
      notice={
        hardwareHold !== null ? (
          <HardwareHoldView message={hardwareHold} />
        ) : session.notice ? (
          <div className={controls.actionRow} role="status">
            <span>{session.notice}</span>
            <button className={controls.button} onClick={session.dismiss}>Dismiss</button>
          </div>
        ) : null
      }
      sidebar={<AppSidebar activePage={activePage} onPageChange={onPageChange} />}
      feedback={
        <ActionFeedbackView
          isPending={pendingAction !== null}
          feedback={feedback}
          onDismiss={dismissFeedback}
        />
      }
    >
      {children}
    </AppLayoutView>
  );
};
