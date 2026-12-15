import type { LanguagePreference } from "../types/preferences.type";

export type Locale = Exclude<LanguagePreference, "system">;

export const LOCALES: readonly Locale[] = ["pt-BR", "en-US", "es-ES"];
export const FALLBACK_LOCALE: Locale = "en-US";

// An absent or unknown stored value follows the system.
export const normalizeLanguage = (value: unknown): LanguagePreference => {
  return LOCALES.find((locale) => locale === value) ?? "system";
};

// System languages match by their primary subtag, in the user's own order.
export const resolveLocale = (
  preference: LanguagePreference,
  systemLanguages: readonly string[],
): Locale => {
  if (preference !== "system") {
    return preference;
  }

  for (const language of systemLanguages) {
    const primary = language.toLowerCase().split(/[-_]/)[0];
    const match = LOCALES.find((locale) => locale.startsWith(`${primary}-`));

    if (match) {
      return match;
    }
  }

  return FALLBACK_LOCALE;
};
