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

const knownProfileVisuals: Partial<Record<string, PerformanceProfileVisual>> = {
  "low-power": {
    title: "Eco",
    description: "Maximize battery life and reduce noise.",
    iconId: "leaf",
    tone: "eco",
  },
  quiet: {
    title: "Quiet",
    description: "Whisper-quiet operation for light tasks.",
    iconId: "waves",
    tone: "quiet",
  },
  balanced: {
    title: "Balanced",
    description: "Optimal balance between performance and noise.",
    iconId: "scale",
    tone: "balanced",
  },
  "balanced-performance": {
    title: "Performance",
    description: "Boost performance for demanding applications.",
    iconId: "gauge",
    tone: "performanceTone",
  },
  performance: {
    title: "Turbo",
    description: "Maximum performance for extreme workloads.",
    iconId: "swirl",
    tone: "turbo",
  },
};

export const getProfileVisual = (
  profile: PerformanceProfile,
): PerformanceProfileVisual => {
  return (
    knownProfileVisuals[profile.id] ?? {
      title: profile.label,
      description: "Profile reported by the system.",
      iconId: "gauge",
      tone: "balanced",
    }
  );
};
