import { invoke } from "@tauri-apps/api/core";
import type { SessionStatus } from "../../../types/session.type";

export const setLoginLaunch = (enabled: boolean): Promise<SessionStatus> =>
  invoke<SessionStatus>("set_login_launch", { enabled });
