import type { AppNavigationItem } from "./app.types";

export const appNavigationItems: AppNavigationItem[] = [
  { id: "dashboard", labelKey: "nav.dashboard", isEnabled: true },
  { id: "performance", labelKey: "nav.performance", isEnabled: true },
  { id: "lighting", labelKey: "nav.lighting", isEnabled: true },
  { id: "power", labelKey: "nav.power", isEnabled: true },
  { id: "presets", labelKey: "nav.presets", isEnabled: true },
  { id: "settings", labelKey: "nav.settings", isEnabled: true },
];
