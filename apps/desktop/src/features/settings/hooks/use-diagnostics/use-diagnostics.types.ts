import type { AsyncState } from "../../../../shared/types/async-state.type";

import type { RecoveryPlan } from "../../../../shared/types/control-snapshot.type";

export interface RawStatusData {
  hotkey: string;
  display: string;
  systemStatus: string;
  driverStatus: string;
}

export type CopyStatus = "idle" | "copied" | "failed";

export interface UseDiagnosticsResult {
  recovery: AsyncState<RecoveryPlan>;
  observe: () => Promise<void>;
  rawStatusState: AsyncState<RawStatusData>;
  appVersion: string | null;
  copyStatus: CopyStatus;
  copyReport: (report: string) => Promise<void>;
  reloadRawStatus: () => Promise<void>;
}
