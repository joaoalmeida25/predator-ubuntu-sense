import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactNode } from "react";

import type { PresetApplyReport } from "../../hooks/use-presets/use-presets.types";

export interface PresetListItem {
  reminders: {
    launch: boolean;
    disabled: boolean;
    approve: (login: boolean, resume: boolean) => void;
  } | null;
  id: string;
  name: string;
  summary: string;
  warning: string | null;
  applyLabel: string;
  isApplyDisabled: boolean;
  isReviewRequired: boolean;
  isReviewDisabled: boolean;
  isApplying: boolean;
  isDeleting: boolean;
  isConfirmingDelete: boolean;
  onApply: () => void;
  onConfirmReview: () => void;
  onEdit: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

export interface PresetsViewProps {
  i18n: Translator;
  items: PresetListItem[];
  isLoading: boolean;
  loadError: string | null;
  notice: string | null;
  applyReport: PresetApplyReport | null;
  isDeleteDisabled: boolean;
  isStorageUncertain: boolean;
  editor: ReactNode;
  onReload: () => void;
  onDismissNotice: () => void;
  onDismissReport: () => void;
}
