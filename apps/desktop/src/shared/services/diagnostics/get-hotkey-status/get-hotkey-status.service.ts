import { invoke } from "../../../utils/diagnostic-invoke.utils";


export const getHotkeyStatus = (): Promise<string> =>
  invoke<string>("get_hotkey_status");
