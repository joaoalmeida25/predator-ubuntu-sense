import { invoke } from "@tauri-apps/api/core";
import type { SessionStatus, SessionReview } from "../../../types/session.type";

export const saveSessionReview = (review: SessionReview, expected: SessionReview): Promise<SessionStatus> =>
  invoke<SessionStatus>("save_session_review", { review, expected });
