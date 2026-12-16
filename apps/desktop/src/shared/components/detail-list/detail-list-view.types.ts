export interface DetailListItem {
  id: string;
  label: string;
  value: string;
  // When set, the value is shown as a status badge (faithful to the state).
  tone?: "ok" | "warning";
}

export interface DetailListViewProps {
  items: DetailListItem[];
  emptyMessage: string;
}
