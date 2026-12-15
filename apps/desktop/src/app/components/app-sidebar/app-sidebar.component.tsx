import type { ReactElement } from "react";

import predatorMarkUrl from "../../../assets/brand/predator-ubuntu-mark.svg";
import { useControlCenter } from "../../../shared/context/control-center/control-center.context";
import { appNavigationItems } from "../../app-navigation.config";
import type { AppPageId } from "../../app.types";
import { AppSidebarView } from "./app-sidebar-view.component";

interface AppSidebarProps {
  activePage: AppPageId;
  onPageChange: (pageId: AppPageId) => void;
}

export const AppSidebar = ({
  activePage,
  onPageChange,
}: AppSidebarProps): ReactElement => {
  const { i18n, snapshotState } = useControlCenter();
  const isConnected = snapshotState.status === "success";

  return (
    <AppSidebarView
      activePage={activePage}
      brandMarkUrl={predatorMarkUrl}
      navigationLabel={i18n.t("nav.label")}
      deviceLabel={i18n.t("shell.device")}
      deviceName={
        snapshotState.data?.system.model ?? i18n.t("shell.modelUnknown")
      }
      statusLabel={i18n.t(
        isConnected
          ? "shell.live"
          : snapshotState.data
            ? "shell.stale"
            : "shell.offline",
      )}
      isConnected={isConnected}
      navigationItems={appNavigationItems.map((item) => ({
        id: item.id,
        label: i18n.t(item.labelKey),
        isEnabled: item.isEnabled,
      }))}
      onPageChange={onPageChange}
    />
  );
};
