import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactNode } from "react";

import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type { ProcessorMetrics } from "../../../../shared/utils/processor-metrics.utils";
import type { OptionGroupOption } from "../../../../shared/components/option-group/option-group-view.types";
import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { PerformanceProfile } from "../../../../shared/types/performance-profile.type";
import type { PerformanceProfileVisual } from "../../config/performance-profile-visuals.config";

export interface PerformanceProfileCardItem {
  profile: PerformanceProfile;
  visual: PerformanceProfileVisual;
  isUpdating: boolean;
}

export interface PerformanceViewProps {
  i18n: Translator;
  profileCards: PerformanceProfileCardItem[];
  profileCapability: Capability;
  isProfileDisabled: boolean;
  cpuMetrics: ProcessorMetrics;
  gpuMetrics: ProcessorMetrics;
  fanItems: DetailListItem[];
  fanCapability: Capability;
  fanModeOptions: OptionGroupOption[];
  isFanModeDisabled: boolean;
  fanControls: ReactNode;
  fanCurve: ReactNode;
  onProfileChange: (profile: PerformanceProfile) => void;
  onFanModeChange: (mode: string) => void;
}
