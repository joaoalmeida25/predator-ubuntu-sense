import { invoke } from "@tauri-apps/api/core";

export const authorizeDesktopControls = (): Promise<void> =>
  invoke<void>("authorize_desktop_controls");
