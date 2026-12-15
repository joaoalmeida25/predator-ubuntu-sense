import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { Preferences } from "../../../types/preferences.type";

export const savePreferences = async (
  preferences: Preferences,
): Promise<Preferences> => {
  return invoke<Preferences>("save_preferences", { preferences });
};
