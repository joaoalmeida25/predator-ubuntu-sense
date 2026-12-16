import type { ReactNode } from "react";

export interface PanelCardViewProps {
  title: string;
  label?: string;
  // Boxed surface, only for groups that carry complex interaction.
  isBoxed?: boolean;
  children: ReactNode;
}
