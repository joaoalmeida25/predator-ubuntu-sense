import type { Translator } from "../../../shared/i18n/translator.utils";

export interface DesktopAuthorizationNoticeViewProps {
  i18n: Translator;
  connecting: boolean;
  disabled: boolean;
  error: string | null;
  onAuthorize: () => void;
}
