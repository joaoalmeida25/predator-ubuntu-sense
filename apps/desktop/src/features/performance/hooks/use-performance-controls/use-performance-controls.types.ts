import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";

export interface UsePerformanceControlsResult {
  changeProfile: (profile: PerformanceProfile) => Promise<void>;
  changeFanMode: (mode: string) => Promise<void>;
}
