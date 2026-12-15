import { enUS, type Dictionary, type MessageKey } from "./en-us.dictionary.ts";
import { esES } from "./es-es.dictionary.ts";
import type { Locale } from "./locale.utils.ts";
import { ptBR } from "./pt-br.dictionary.ts";

export const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = {
  "en-US": enUS,
  "pt-BR": ptBR,
  "es-ES": esES,
};

// A parameter may itself be a message, such as the name of a setting.
export type MessageParams = Readonly<
  Record<string, string | number | { key: MessageKey }>
>;

export interface LocalizedMessage {
  key: MessageKey;
  params?: MessageParams;
}

export interface Translator {
  locale: Locale;
  t: (key: MessageKey, params?: MessageParams) => string;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
}

export const createTranslator = (locale: Locale): Translator => {
  const dictionary = DICTIONARIES[locale];
  const number: Translator["number"] = (value, options) =>
    new Intl.NumberFormat(locale, options).format(value);
  const t: Translator["t"] = (key, params) =>
    dictionary[key].replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      const value = params?.[name];

      if (value === undefined) {
        return placeholder;
      }

      if (typeof value === "object") {
        return dictionary[value.key];
      }

      return typeof value === "number" ? number(value) : value;
    });

  return { locale, t, number };
};

export const englishTranslator = createTranslator("en-US");
