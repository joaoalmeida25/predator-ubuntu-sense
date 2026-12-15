import type { ReactNode } from "react";

import type { Translator } from "../../i18n/translator.utils";

export interface SnapshotGateViewProps {
  i18n: Translator;
  children: ReactNode;
  error: string | null;
  hasData: boolean;
  isRefreshing: boolean;
  onRetry: () => void;
}
