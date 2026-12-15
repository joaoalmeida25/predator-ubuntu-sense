import { invoke } from "@tauri-apps/api/core";
import type { RecoveryPlan } from "../../../types/control-snapshot.type";

export const getRecoveryPlan = (): Promise<RecoveryPlan> =>
  invoke<RecoveryPlan>("get_recovery_plan");
