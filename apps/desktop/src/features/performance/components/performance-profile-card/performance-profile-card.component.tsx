import type { ReactElement } from "react";

import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { PerformanceProfileVisual } from "../../config/performance-profile-visuals.config";
import { PerformanceProfileCardView } from "./performance-profile-card-view.component";

interface PerformanceProfileCardProps {
  isDisabled: boolean;
  isUnavailable: boolean;
  isUpdating: boolean;
  profile: PerformanceProfile;
  visual: PerformanceProfileVisual;
  onProfileChange: (profile: PerformanceProfile) => void;
}

export const PerformanceProfileCard = ({
  profile,
  visual,
  isUpdating,
  isDisabled,
  isUnavailable,
  onProfileChange,
}: PerformanceProfileCardProps): ReactElement => {
  const ariaLabel = isUpdating
    ? `Applying ${visual.title} performance profile`
    : profile.isCurrent
    ? `${visual.title} profile is active`
    : `Apply ${visual.title} performance profile`;

  const handleSelect = (): void => {
    onProfileChange(profile);
  };

  return (
    <PerformanceProfileCardView
      ariaLabel={ariaLabel}
      profile={profile}
      visual={visual}
      isUpdating={isUpdating}
      isDisabled={isDisabled}
      isUnavailable={isUnavailable}
      onSelect={handleSelect}
    />
  );
};
