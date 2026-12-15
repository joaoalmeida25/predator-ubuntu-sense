import type { AsyncState } from "../../types/async-state.type";
import type { ControlSnapshot } from "../../types/control-snapshot.type";

export interface UseControlSnapshotResult {
  snapshotState: AsyncState<ControlSnapshot>;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
  refreshManually: () => Promise<void>;
}
