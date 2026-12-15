import type { Preset } from "./preset.type";

export interface SessionReview {
  login: boolean;
  resume: boolean;
  approved: Preset | null;
}

export interface SessionStatus {
  enabled: boolean;
  reviewEnabled: boolean;
  launch: boolean;
  review: SessionReview;
  watching: boolean;
  error: string | null;
  notice: string | null;
  sequence: number;
}
