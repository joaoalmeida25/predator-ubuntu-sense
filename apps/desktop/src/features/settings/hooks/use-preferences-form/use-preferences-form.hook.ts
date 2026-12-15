import { normalizeLanguage } from "../../../../shared/i18n/locale.utils";
import type { LanguagePreference } from "../../../../shared/types/preferences.type";
import { useState } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import {
  clampPollInterval,
  DEFAULT_POLL_INTERVAL_SECONDS,
  MAX_POLL_INTERVAL_SECONDS,
  MIN_POLL_INTERVAL_SECONDS,
} from "../../../../shared/utils/poll-interval.utils";
import type { UsePreferencesFormResult } from "./use-preferences-form.types";

export const usePreferencesForm = (): UsePreferencesFormResult => {
  const { preferencesState, persistPreferences, runAction, i18n } =
    useControlCenter();
  const [editedValue, setEditedValue] = useState<string | null>(null);
  const [editedLanguage, setLanguage] = useState<LanguagePreference | null>(null);
  const language = editedLanguage ?? normalizeLanguage(preferencesState.data?.language);
  const intervalValue =
    editedValue ??
    String(
      preferencesState.data?.pollIntervalSeconds ??
        DEFAULT_POLL_INTERVAL_SECONDS,
    );
  const seconds = Number(intervalValue);
  const isValid =
    Number.isInteger(seconds) && seconds === clampPollInterval(seconds);

  const submit = async (): Promise<void> => {
    if (!isValid || preferencesState.status !== "success") {
      return;
    }

    const submittedValue = editedValue;
    const stored = preferencesState.data;
    const submittedLanguage = editedLanguage;
    const saved = await runAction({
      key: "preferences",
      isHardwareWrite: false,
      action: () =>
        persistPreferences({
          ...stored,
          pollIntervalSeconds: seconds,
          language,
        }),
      describe: () => ({ tone: "success", message: "Preferences saved.", localized: { key: "settings.saved" } }),
      refreshAfter: false,
    });

    // Text typed while the save was pending is kept.
    if (saved) {
      setLanguage((current) => current === submittedLanguage ? null : current);
      setEditedValue((currentValue) =>
        currentValue === submittedValue ? null : currentValue,
      );
    }
  };

  return {
    intervalValue,
    language,
    setLanguage,
    validationMessage: isValid
      ? null
      : i18n.t("settings.intervalError", { min: MIN_POLL_INTERVAL_SECONDS, max: MAX_POLL_INTERVAL_SECONDS }),
    setIntervalValue: setEditedValue,
    submit,
  };
};
