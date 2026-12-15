import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { RecoveryPlan } from "../../../types/control-snapshot.type";

export const getRecoveryPlan = (): Promise<RecoveryPlan> =>
  invoke<RecoveryPlan>("get_recovery_plan");
