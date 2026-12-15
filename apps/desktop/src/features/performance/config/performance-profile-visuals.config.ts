import type { MessageKey } from "../../../shared/i18n/en-us.dictionary";
import type { Translator } from "../../../shared/i18n/translator.utils";
import { getProfileLabel } from "../../../shared/utils/profile-label.utils";
import type { PerformanceProfile } from "../../../shared/types/performance-profile.type";

export type PerformanceProfileTone =
  | "eco"
  | "quiet"
  | "balanced"
  | "performanceTone"
  | "turbo";

export type PerformanceProfileIconId =
  | "leaf"
  | "waves"
  | "scale"
  | "gauge"
  | "swirl";

export interface PerformanceProfileVisual {
  title: string;
  description: string;
  iconId: PerformanceProfileIconId;
  tone: PerformanceProfileTone;
}

const knownProfileVisuals: Partial<Record<string, Omit<PerformanceProfileVisual, "title" | "description"> & { description: MessageKey }>> = {
  "low-power": {
    description: "profile.eco.description",
    iconId: "leaf",
    tone: "eco",
  },
  quiet: {
    description: "profile.quiet.description",
    iconId: "waves",
    tone: "quiet",
  },
  balanced: {
    description: "profile.balanced.description",
    iconId: "scale",
    tone: "balanced",
  },
  "balanced-performance": {
    description: "profile.performance.description",
    iconId: "gauge",
    tone: "performanceTone",
  },
  performance: {
    description: "profile.turbo.description",
    iconId: "swirl",
    tone: "turbo",
  },
};

export const getProfileVisual = (
  profile: PerformanceProfile,
  i18n: Translator,
): PerformanceProfileVisual => {
  const visual = Object.prototype.hasOwnProperty.call(knownProfileVisuals, profile.id)
    ? knownProfileVisuals[profile.id]
    : undefined;

  return {
    title: getProfileLabel(profile.id, profile.label, i18n),
    description: i18n.t(visual?.description ?? "profile.other.description"),
    iconId: visual?.iconId ?? "gauge",
    tone: visual?.tone ?? "balanced",
  };
};
