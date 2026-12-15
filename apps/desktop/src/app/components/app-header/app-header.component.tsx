import type { ReactElement } from "react";

import { useControlCenter } from "../../../shared/context/control-center/control-center.context";
import { getProfileLabel } from "../../../shared/utils/profile-label.utils";
import type { AppPageId } from "../../app.types";
import { AppHeaderView } from "./app-header-view.component";
import type { AppHeaderViewProps } from "./app-header-view.types";

interface AppHeaderProps {
  activePage: AppPageId;
}

const pageTitles: Record<AppPageId, string> = {
  dashboard: "Overview",
  performance: "Performance",
  lighting: "Lighting",
  power: "Power",
  presets: "Presets",
  settings: "Settings",
};

export const AppHeader = ({ activePage }: AppHeaderProps): ReactElement => {
  const { snapshotState } = useControlCenter();
  const snapshot = snapshotState.data;
  const currentProfile =
    snapshot?.performance.profiles.find((profile) => profile.isCurrent) ?? null;
  const currentProfileId =
    currentProfile?.id ?? snapshot?.performance.currentProfile ?? null;

  let status: Pick<AppHeaderViewProps, "statusLabel" | "isStatusHealthy">;

  if (snapshotState.status === "success") {
    status = { statusLabel: "Status live", isStatusHealthy: true };
  } else if (snapshotState.status === "error") {
    status = {
      statusLabel: snapshot ? "Status stale" : "Status unavailable",
      isStatusHealthy: false,
    };
  } else {
    status = { statusLabel: "Reading status…", isStatusHealthy: false };
  }

  return (
    <AppHeaderView
      pageTitle={pageTitles[activePage]}
      profileLabel={
        currentProfileId !== null
          ? getProfileLabel(currentProfileId, currentProfile?.label)
          : "Profile not available"
      }
      osLabel={snapshot?.system.osVersion ?? "OS not available"}
      {...status}
    />
  );
};
