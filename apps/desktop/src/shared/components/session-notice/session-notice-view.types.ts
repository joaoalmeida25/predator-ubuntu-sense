import type { Translator } from "../../i18n/translator.utils";

export interface SessionNoticeViewProps {
  i18n: Translator;
  message: string;
  onDismiss: () => void;
}
