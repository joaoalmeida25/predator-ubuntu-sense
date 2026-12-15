import { invoke } from "../../../utils/diagnostic-invoke.utils";

export const getSystemStatus = async (): Promise<string> => {
  return invoke<string>("get_system_status");
};
