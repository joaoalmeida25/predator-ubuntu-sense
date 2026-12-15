import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { SessionStatus } from "../../../types/session.type";

export const setLoginLaunch = (enabled: boolean): Promise<SessionStatus> =>
  invoke<SessionStatus>("set_login_launch", { enabled });
