import { invoke } from "../../../utils/diagnostic-invoke.utils";

export const getDriverStatus = async (): Promise<string> => {
  return invoke<string>("get_driver_status");
};
