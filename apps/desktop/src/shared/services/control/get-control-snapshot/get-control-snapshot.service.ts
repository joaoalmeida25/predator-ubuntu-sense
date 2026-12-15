import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { ReportedSnapshot } from "../../../types/control-snapshot.type";

export const getControlSnapshot = async (): Promise<ReportedSnapshot> => {
  return invoke<ReportedSnapshot>("get_control_snapshot");
};
