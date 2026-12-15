import { invoke } from "@tauri-apps/api/core";


export const getHotkeyStatus = (): Promise<string> =>
  invoke<string>("get_hotkey_status");
