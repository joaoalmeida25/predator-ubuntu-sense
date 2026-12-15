import { invoke } from "../../../utils/diagnostic-invoke.utils";
import type { SessionStatus, SessionReview } from "../../../types/session.type";

export const saveSessionReview = (review: SessionReview, expected: SessionReview): Promise<SessionStatus> =>
  invoke<SessionStatus>("save_session_review", { review, expected });
