import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { SessionStatus } from "../../../types/session.type";

export const getSessionStatus = (): Promise<SessionStatus> =>
  invoke<SessionStatus>("get_session_status");
