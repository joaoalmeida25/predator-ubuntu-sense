import type { ReactElement } from "react";

import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { PerformanceProfileVisual } from "../../config/performance-profile-visuals.config";
import { PerformanceProfileCardView } from "./performance-profile-card-view.component";

interface PerformanceProfileCardProps {
  ariaLabel: string;
  isDisabled: boolean;
  isUnavailable: boolean;
  isUpdating: boolean;
  profile: PerformanceProfile;
  visual: PerformanceProfileVisual;
  onProfileChange: (profile: PerformanceProfile) => void;
}

export const PerformanceProfileCard = ({
  ariaLabel,
  profile,
  visual,
  isUpdating,
  isDisabled,
  isUnavailable,
  onProfileChange,
}: PerformanceProfileCardProps): ReactElement => {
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
