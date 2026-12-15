import { useCallback, useEffect, useState } from "react";

import { getPreferences } from "../../services/preferences/get-preferences/get-preferences.service";
import { savePreferences } from "../../services/preferences/save-preferences/save-preferences.service";
import type { AsyncState } from "../../types/async-state.type";
import type { Preferences } from "../../types/preferences.type";
import { isStorageUncertainMessage } from "../../utils/backend-error.utils";
import { getErrorMessage } from "../../utils/error-message.utils";
import type { UsePreferencesResult } from "./use-preferences.types";

export const usePreferences = (): UsePreferencesResult => {
  const [preferencesState, setPreferencesState] = useState<
    AsyncState<Preferences>
  >({
    status: "idle",
    data: null,
    error: null,
  });

  const reloadPreferences = useCallback(async (): Promise<void> => {
    setPreferencesState((currentState) => ({
      status: "loading",
      data: currentState.data,
      error: null,
    }));

    try {
      const preferences = await getPreferences();
      setPreferencesState({
        status: "success",
        data: preferences,
        error: null,
      });
    } catch (error: unknown) {
      setPreferencesState((currentState) => ({
        status: "error",
        data: currentState.data,
        error: getErrorMessage(error),
      }));
    }
  }, []);

  const persistPreferences = useCallback(
    async (preferences: Preferences): Promise<Preferences> => {
      let savedPreferences: Preferences;

      try {
        savedPreferences = await savePreferences(preferences);
      } catch (error: unknown) {
        // The write may be stored, so read it back before another attempt.
        // Saving stays disabled if this read fails.
        if (isStorageUncertainMessage(getErrorMessage(error))) {
          await reloadPreferences();
        }

        throw error;
      }

      setPreferencesState({
        status: "success",
        data: savedPreferences,
        error: null,
      });

      return savedPreferences;
    },
    [reloadPreferences],
  );

  useEffect(() => {
    void reloadPreferences();
  }, [reloadPreferences]);

  return { preferencesState, reloadPreferences, persistPreferences };
};
