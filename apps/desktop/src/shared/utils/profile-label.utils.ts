import type { MessageKey } from "../i18n/en-us.dictionary.ts";
import { englishTranslator, type Translator } from "../i18n/translator.utils.ts";

const PROFILE_LABELS = new Map<string, MessageKey>([
  ["low-power", "profile.eco"],
  ["quiet", "profile.quiet"],
  ["balanced", "profile.balanced"],
  ["balanced-performance", "profile.performance"],
  ["performance", "profile.turbo"],
]);

export const getProfileLabel = (
  id: string,
  reportedLabel?: string,
  i18n: Translator = englishTranslator,
): string => {
  const key = PROFILE_LABELS.get(id);

  return key ? i18n.t(key) : reportedLabel?.trim() || id;
};

export const toProfileParam = (id: string): { key: MessageKey } | string => {
  const key = PROFILE_LABELS.get(id);

  return key ? { key } : id;
};
