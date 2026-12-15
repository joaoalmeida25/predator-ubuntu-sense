import { invoke } from "@tauri-apps/api/core";


export const observeModeKey = (): Promise<boolean> =>
  invoke<boolean>("observe_mode_key");
