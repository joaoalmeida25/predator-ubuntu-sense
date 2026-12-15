import { invoke } from "@tauri-apps/api/core";


export const getDisplayStatus = (): Promise<string> =>
  invoke<string>("get_display_status");
