import type { AsyncState } from "../../types/async-state.type";
import type { ControlSnapshot } from "../../types/control-snapshot.type";

export interface UseControlSnapshotResult {
  snapshotState: AsyncState<ControlSnapshot>;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
  refreshManually: () => Promise<void>;
  // The result of the last read, or null if that read failed. Unlike the state
  // it is current right after `refresh` resolves.
  readLatest: () => ControlSnapshot | null;
}
