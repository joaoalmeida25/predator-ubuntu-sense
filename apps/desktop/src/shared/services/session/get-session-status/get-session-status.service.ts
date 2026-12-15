import { invoke } from "@tauri-apps/api/core";
import type { SessionStatus } from "../../../types/session.type";

export const getSessionStatus = (): Promise<SessionStatus> =>
  invoke<SessionStatus>("get_session_status");
