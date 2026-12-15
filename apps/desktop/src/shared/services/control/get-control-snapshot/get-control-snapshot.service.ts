import { invoke } from "@tauri-apps/api/core";

import type { ControlSnapshot } from "../../../types/control-snapshot.type";

export const getControlSnapshot = async (): Promise<ControlSnapshot> => {
  return invoke<ControlSnapshot>("get_control_snapshot");
};
