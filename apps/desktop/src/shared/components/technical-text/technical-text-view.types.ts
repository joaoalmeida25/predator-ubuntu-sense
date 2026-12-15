import type { TechnicalText } from "../../i18n/technical-message.utils";
import type { Translator } from "../../i18n/translator.utils";

export interface TechnicalTextViewProps {
  i18n: Translator;
  message: TechnicalText;
  // Advanced diagnostics show every original, not only the unclear ones.
  showOriginal?: boolean;
}
