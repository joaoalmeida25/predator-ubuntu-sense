import type { ReactNode } from "react";

export interface SnapshotGateViewProps {
  children: ReactNode;
  error: string | null;
  hasData: boolean;
  isRefreshing: boolean;
  onRetry: () => void;
}
