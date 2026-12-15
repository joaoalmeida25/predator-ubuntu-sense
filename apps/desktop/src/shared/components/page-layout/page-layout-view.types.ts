import type { ReactNode } from "react";

export interface PageLayoutViewProps {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}
