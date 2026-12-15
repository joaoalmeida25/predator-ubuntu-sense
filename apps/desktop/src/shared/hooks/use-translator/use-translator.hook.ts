import { useEffect, useMemo, useSyncExternalStore } from "react";

import { normalizeLanguage, resolveLocale } from "../../i18n/locale.utils";
import {
  createTranslator,
  type Translator,
} from "../../i18n/translator.utils";
import type { LanguagePreference } from "../../types/preferences.type";

const subscribeToSystemLanguage = (onChange: () => void): (() => void) => {
  window.addEventListener("languagechange", onChange);

  return () => window.removeEventListener("languagechange", onChange);
};

const getSystemLanguages = (): string => navigator.languages.join(",");

export const useTranslator = (
  preference: LanguagePreference | undefined,
): Translator => {
  const systemLanguages = useSyncExternalStore(
    subscribeToSystemLanguage,
    getSystemLanguages,
  );
  const locale = resolveLocale(
    normalizeLanguage(preference),
    systemLanguages.split(","),
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return useMemo(() => createTranslator(locale), [locale]);
};
