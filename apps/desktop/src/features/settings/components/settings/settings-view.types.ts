import type { DetailListItem } from "../../../../shared/components/detail-list/detail-list-view.types";
import type {
  CopyStatus,
  RawStatusData,
} from "../../hooks/use-diagnostics/use-diagnostics.types";

import type { SessionStatus } from "../../../../shared/types/session.type";

export interface SettingsViewProps {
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
  intervalValue: string;
  minInterval: number;
  maxInterval: number;
  validationMessage: string | null;
  preferencesError: string | null;
  isSaveDisabled: boolean;
  isSaving: boolean;
  appVersion: string;
  runtimeItems: DetailListItem[];
  capabilityItems: DetailListItem[];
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
