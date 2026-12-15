import { invoke } from "@tauri-apps/api/core";

import type { Preferences } from "../../../types/preferences.type";

export const getPreferences = async (): Promise<Preferences> => {
  return invoke<Preferences>("get_preferences");
};
