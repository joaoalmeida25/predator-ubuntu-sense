import type { ReactElement } from "react";

import predatorMarkUrl from "../../../assets/brand/predator-ubuntu-mark.svg";
import laptopThumbUrl from "../../../assets/device/predator-laptop-thumb.webp";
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
  const { snapshotState } = useControlCenter();
  const system = snapshotState.data?.system;

  return (
    <AppSidebarView
      activePage={activePage}
      brandMarkUrl={predatorMarkUrl}
      deviceImageUrl={laptopThumbUrl}
      deviceName={system?.model ?? "Model not available"}
      osLabel={system?.osVersion ?? "OS not available"}
      isConnected={snapshotState.status === "success"}
      navigationItems={appNavigationItems}
      onPageChange={onPageChange}
    />
  );
};
