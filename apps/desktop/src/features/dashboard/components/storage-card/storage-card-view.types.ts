import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { StorageSummary } from "../../utils/storage-summary.utils";

export interface StorageCardViewProps {
  i18n: Translator;
  title: string;
  summary: StorageSummary;
}
