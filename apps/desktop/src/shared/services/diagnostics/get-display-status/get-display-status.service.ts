import { invoke } from "../../../utils/diagnostic-invoke.utils";


export const getDisplayStatus = (): Promise<string> =>
  invoke<string>("get_display_status");
