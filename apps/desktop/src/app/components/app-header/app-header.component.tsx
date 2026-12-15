import type { ReactElement } from "react";

import { useControlCenter } from "../../../shared/context/control-center/control-center.context";
import type { MessageKey } from "../../../shared/i18n/en-us.dictionary";
import type { AsyncState } from "../../../shared/types/async-state.type";
import type { ControlSnapshot } from "../../../shared/types/control-snapshot.type";
import { getProfileLabel } from "../../../shared/utils/profile-label.utils";
import type { AppPageId } from "../../app.types";
import { AppHeaderView } from "./app-header-view.component";

interface AppHeaderProps {
  activePage: AppPageId;
}

const pageTitles: Record<AppPageId, MessageKey> = {
  dashboard: "nav.dashboard",
  performance: "nav.performance",
  lighting: "nav.lighting",
  power: "nav.power",
  presets: "nav.presets",
  settings: "nav.settings",
};

const getStatusKey = (state: AsyncState<ControlSnapshot>): MessageKey => {
  if (state.status === "success") {
    return "shell.live";
  }

  if (state.status === "error") {
    return state.data ? "shell.stale" : "shell.offline";
  }

  return "shell.reading";
};

export const AppHeader = ({ activePage }: AppHeaderProps): ReactElement => {
  const { i18n, snapshotState } = useControlCenter();
  const snapshot = snapshotState.data;
  const currentProfile =
    snapshot?.performance.profiles.find((profile) => profile.isCurrent) ?? null;
  const currentProfileId =
    currentProfile?.id ?? snapshot?.performance.currentProfile ?? null;

  return (
    <AppHeaderView
      statusAreaLabel={i18n.t("shell.status")}
      pageTitle={i18n.t(pageTitles[activePage])}
      profileLabel={
        currentProfileId !== null
          ? getProfileLabel(currentProfileId, currentProfile?.label, i18n)
          : i18n.t("shell.profileUnknown")
      }
      osLabel={snapshot?.system.osVersion ?? i18n.t("shell.osUnknown")}
      statusLabel={i18n.t(getStatusKey(snapshotState))}
      isStatusHealthy={snapshotState.status === "success"}
    />
  );
};
