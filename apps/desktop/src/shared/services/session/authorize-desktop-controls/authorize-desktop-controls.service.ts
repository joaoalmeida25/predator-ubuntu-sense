import { invoke } from "@tauri-apps/api/core";

export const authorizeDesktopControls = (): Promise<void> =>
  invoke<void>("authorize_desktop_controls");

type StartupAuthorization = "authorized" | "skipped";

export const authorizeDesktopControlsAtStartup = (): Promise<StartupAuthorization> =>
  invoke<StartupAuthorization>("authorize_desktop_controls_at_startup");
