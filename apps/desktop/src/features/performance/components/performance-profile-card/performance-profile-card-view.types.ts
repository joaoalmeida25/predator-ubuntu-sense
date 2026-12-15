import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { PerformanceProfileVisual } from "../../config/performance-profile-visuals.config";

export interface PerformanceProfileCardViewProps {
  ariaLabel: string;
  isDisabled: boolean;
  isUnavailable: boolean;
  isUpdating: boolean;
  profile: PerformanceProfile;
  visual: PerformanceProfileVisual;
  onSelect: () => void;
}
