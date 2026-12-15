import type { AppPageId } from "../../app.types";

export interface AppSidebarItem {
  id: AppPageId;
  label: string;
  isEnabled: boolean;
}

export interface AppSidebarViewProps {
  activePage: AppPageId;
  brandMarkUrl: string;
  navigationLabel: string;
  deviceLabel: string;
  deviceName: string;
  statusLabel: string;
  isConnected: boolean;
  navigationItems: AppSidebarItem[];
  onPageChange: (pageId: AppPageId) => void;
}
