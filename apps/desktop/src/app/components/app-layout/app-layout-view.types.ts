import type { ReactNode } from "react";

export interface AppLayoutViewProps {
  children: ReactNode;
  feedback: ReactNode;
  header: ReactNode;
  notice: ReactNode;
  sidebar: ReactNode;
}
