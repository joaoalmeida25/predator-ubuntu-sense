import type { ReactNode } from "react";

import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type { MetricRingViewProps } from "../../../../shared/components/metric-ring/metric-ring-view.types";
import type { OptionGroupOption } from "../../../../shared/components/option-group/option-group-view.types";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { PerformanceProfileVisual } from "../../config/performance-profile-visuals.config";

export interface PerformanceProfileCardItem {
  profile: PerformanceProfile;
  visual: PerformanceProfileVisual;
  isUpdating: boolean;
}

export interface TemperatureItem {
  id: string;
  label: string;
  value: string;
  percent: number | null;
}

export interface PerformanceViewProps {
  profileCards: PerformanceProfileCardItem[];
  profileCapability: Capability;
  isProfileDisabled: boolean;
  loadMetrics: MetricRingViewProps[];
  thermalImageUrl: string;
  temperatures: TemperatureItem[];
  fanItems: DetailListItem[];
  fanCapability: Capability;
  fanModeOptions: OptionGroupOption[];
  isFanModeDisabled: boolean;
  fanControls: ReactNode;
  fanCurve: ReactNode;
  onProfileChange: (profile: PerformanceProfile) => void;
  onFanModeChange: (mode: string) => void;
}
