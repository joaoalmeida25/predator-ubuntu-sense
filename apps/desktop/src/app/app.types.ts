import type { MessageKey } from "../shared/i18n/en-us.dictionary";

export type AppPageId =
  | "dashboard"
  | "performance"
  | "lighting"
  | "power"
  | "presets"
  | "settings";

export interface AppNavigationItem {
  id: AppPageId;
  labelKey: MessageKey;
  isEnabled: boolean;
}
