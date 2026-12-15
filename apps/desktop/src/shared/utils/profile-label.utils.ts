const PROFILE_LABELS: Partial<Record<string, string>> = {
  "low-power": "Eco",
  quiet: "Quiet",
  balanced: "Balanced",
  "balanced-performance": "Performance",
  performance: "Turbo",
};

// Known IDs always read the same. Unknown ones keep the reported label, and
// fall back to the raw ID.
export const getProfileLabel = (id: string, reportedLabel?: string): string => {
  return PROFILE_LABELS[id] ?? (reportedLabel?.trim() || id);
};
