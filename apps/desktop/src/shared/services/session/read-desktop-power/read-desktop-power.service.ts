import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface DesktopPower {
  active: boolean;
  busy: boolean;
  watts: number | null;
}

export const readDesktopPower = (): Promise<DesktopPower> =>
  invoke<DesktopPower>("read_desktop_power");

export const onDesktopSessionClosed = (clear: () => void): Promise<UnlistenFn> =>
  listen("desktop-session-closed", clear);
