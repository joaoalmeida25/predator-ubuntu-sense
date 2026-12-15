import type { Translator } from "../../i18n/translator.utils";

export interface CapabilityNoticeViewProps {
  i18n: Translator;
  reason: string | null;
}
