import type { ReactElement } from "react";

import { useControlCenter } from "../../context/control-center/control-center.context";
import type { ControlSnapshot } from "../../types/control-snapshot.type";
import { SnapshotGateView } from "./snapshot-gate-view.component";

interface SnapshotGateProps {
  children: (snapshot: ControlSnapshot) => ReactElement;
}

export const SnapshotGate = ({ children }: SnapshotGateProps): ReactElement => {
  const { i18n, snapshotState, isRefreshing, refreshManually } =
    useControlCenter();

  return (
    <SnapshotGateView
      i18n={i18n}
      error={snapshotState.error}
      hasData={snapshotState.data !== null}
      isRefreshing={isRefreshing}
      onRetry={() => void refreshManually()}
    >
      {snapshotState.data ? children(snapshotState.data) : null}
    </SnapshotGateView>
  );
};
