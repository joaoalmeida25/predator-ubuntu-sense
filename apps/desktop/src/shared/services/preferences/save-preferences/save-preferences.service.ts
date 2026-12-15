import { invoke } from "@tauri-apps/api/core";

import type { Preferences } from "../../../types/preferences.type";

export const savePreferences = async (
  preferences: Preferences,
): Promise<Preferences> => {
  return invoke<Preferences>("save_preferences", { preferences });
};
