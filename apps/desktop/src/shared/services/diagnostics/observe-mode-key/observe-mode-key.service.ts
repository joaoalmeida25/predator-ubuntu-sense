import { invoke } from "../../../utils/diagnostic-invoke.utils";


export const observeModeKey = (): Promise<boolean> =>
  invoke<boolean>("observe_mode_key");
