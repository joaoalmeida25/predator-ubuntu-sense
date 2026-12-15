import { invoke } from "../../../utils/diagnostic-invoke.utils";

import type { Preferences } from "../../../types/preferences.type";

export const getPreferences = async (): Promise<Preferences> => {
  return invoke<Preferences>("get_preferences");
};
