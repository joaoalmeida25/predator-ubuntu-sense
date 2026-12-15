import type { AsyncState } from "../../types/async-state.type";
import type { Preferences } from "../../types/preferences.type";

export interface UsePreferencesResult {
  preferencesState: AsyncState<Preferences>;
  reloadPreferences: () => Promise<void>;
  persistPreferences: (preferences: Preferences) => Promise<Preferences>;
}
