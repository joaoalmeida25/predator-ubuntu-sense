export interface UsePreferencesFormResult {
  intervalValue: string;
  validationMessage: string | null;
  setIntervalValue: (value: string) => void;
  submit: () => Promise<void>;
}
