import type { AppNavigationItem, AppPageId } from "../../app.types";

export interface AppSidebarViewProps {
  activePage: AppPageId;
  brandMarkUrl: string;
  deviceImageUrl: string;
  deviceName: string;
  osLabel: string;
  isConnected: boolean;
  navigationItems: AppNavigationItem[];
  onPageChange: (pageId: AppPageId) => void;
}
