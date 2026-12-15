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
  const { preferencesState, persistPreferences, runAction } =
    useControlCenter();
  const [editedValue, setEditedValue] = useState<string | null>(null);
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
    if (!isValid) {
      return;
    }

    const submittedValue = editedValue;
    const saved = await runAction({
      key: "preferences",
      isHardwareWrite: false,
      // Startup and resume behavior are not offered, so they are sent disabled.
      action: () =>
        persistPreferences({
          pollIntervalSeconds: seconds,
          startOnLogin: false,
          reapplyOnResume: false,
        }),
      describe: () => ({ tone: "success", message: "Preferences saved." }),
      refreshAfter: false,
    });

    // Text typed while the save was pending is kept.
    if (saved) {
      setEditedValue((currentValue) =>
        currentValue === submittedValue ? null : currentValue,
      );
    }
  };

  return {
    intervalValue,
    validationMessage: isValid
      ? null
      : `Enter a whole number from ${MIN_POLL_INTERVAL_SECONDS} to ${MAX_POLL_INTERVAL_SECONDS}.`,
    setIntervalValue: setEditedValue,
    submit,
  };
};
