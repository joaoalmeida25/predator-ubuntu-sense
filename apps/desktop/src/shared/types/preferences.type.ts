export type LanguagePreference = "system" | "pt-BR" | "en-US" | "es-ES";

export interface Preferences {
  pollIntervalSeconds: number;
  startOnLogin: boolean;
  reapplyOnResume: boolean;
  // Absent in older stored files and backends, which means "system".
  language?: LanguagePreference;
}
