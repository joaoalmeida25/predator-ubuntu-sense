export type AppPageId =
  | "dashboard"
  | "performance"
  | "lighting"
  | "power"
  | "presets"
  | "settings";

export interface AppNavigationItem {
  id: AppPageId;
  label: string;
  isEnabled: boolean;
  statusLabel?: string;
}
