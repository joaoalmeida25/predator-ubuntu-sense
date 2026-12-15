export interface LightingDraft {
  color?: string;
  brightness?: number;
}

export interface UseLightingControlsResult {
  probe: (target: "lid" | "button") => Promise<void>;
  drafts: Partial<Record<string, LightingDraft>>;
  updateDraft: (deviceId: string, change: LightingDraft) => void;
  applyLighting: (
    deviceId: string,
    color: string,
    brightness: number,
  ) => Promise<void>;
}
