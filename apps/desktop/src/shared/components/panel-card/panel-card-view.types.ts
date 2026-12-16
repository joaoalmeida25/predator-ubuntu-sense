import type { ReactNode } from "react";

export interface PanelCardViewProps {
  title: string;
  label?: string;
  // Decorative linear icon (local SVG) shown beside the title.
  icon?: ReactNode;
  // Slightly roomier padding, for groups that carry complex interaction.
  isBoxed?: boolean;
  children: ReactNode;
}
