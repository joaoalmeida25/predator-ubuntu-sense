import type { LanguagePreference } from "../../../../shared/types/preferences.type";

export interface UsePreferencesFormResult {
  language: LanguagePreference;
  setLanguage: (value: LanguagePreference) => void;
  intervalValue: string;
  validationMessage: string | null;
  setIntervalValue: (value: string) => void;
  submit: () => Promise<void>;
}
