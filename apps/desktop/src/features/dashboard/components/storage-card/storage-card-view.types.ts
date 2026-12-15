import type { StorageSummary } from "../../utils/storage-summary.utils";

export interface StorageCardViewProps {
  title: string;
  emptyVolumesMessage: string;
  summary: StorageSummary;
}
