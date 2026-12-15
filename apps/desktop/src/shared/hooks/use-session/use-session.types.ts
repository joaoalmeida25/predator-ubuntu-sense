import type { AsyncState } from "../../types/async-state.type";
import type { SessionReview, SessionStatus } from "../../types/session.type";

export interface SessionControls {
  state: AsyncState<SessionStatus>;
  notice: string | null;
  dismiss: () => void;
  launch: (enabled: boolean) => void;
  approve: (review: SessionReview) => void;
  reload: () => Promise<void>;
}
