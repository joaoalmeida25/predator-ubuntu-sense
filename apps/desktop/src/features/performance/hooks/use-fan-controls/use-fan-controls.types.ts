import type { FanPair } from "../../../../shared/types/control-snapshot.type";

export interface UseFanControlsResult {
  draft: FanPair;
  updateDraft: (change: Partial<FanPair>) => void;
  applyFanSpeeds: () => Promise<void>;
}
