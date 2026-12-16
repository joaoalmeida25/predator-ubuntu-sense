import type { LanguagePreference } from "../../../../shared/types/preferences.type";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type {
  CopyStatus,
  RawStatusData,
} from "../../hooks/use-diagnostics/use-diagnostics.types";

import type { SessionStatus } from "../../../../shared/types/session.type";

export interface SettingsViewProps {
  i18n: Translator;
  desktopWorking: boolean;
  desktopActive: boolean;
  desktopBusy: boolean;
  desktopError: string | null;
  onAuthorize: () => void;
  sessionStatus: SessionStatus | null;
  sessionError: string | null;
  sessionBusy: boolean;
  onLaunchChange: (enabled: boolean) => void;
  onClearReview: () => void;
  onReloadSession: () => void;
  recoveryLines: string[];
  held: boolean;
  canObserve: boolean;
  observing: boolean;
  onObserve: () => void;
  language: LanguagePreference;
  onLanguageChange: (language: LanguagePreference) => void;
  capabilitySummary: string;
  intervalValue: string;
  minInterval: number;
  maxInterval: number;
  validationMessage: string | null;
  preferencesError: string | null;
  isSaveDisabled: boolean;
  isSaving: boolean;
  appVersion: string;
  runtimeItems: DetailListItem[];
  capabilityItems: (DetailListItem & { available: boolean })[];
  diagnostics: string[];
  rawStatus: RawStatusData | null;
  rawStatusError: string | null;
  report: string;
  copyStatus: CopyStatus;
  isRefreshing: boolean;
  onIntervalChange: (value: string) => void;
  onSave: () => void;
  onReloadPreferences: () => void;
  onRefresh: () => void;
  onCopyReport: () => void;
}
