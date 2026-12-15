export interface DetailListItem {
  id: string;
  label: string;
  value: string;
}

export interface DetailListViewProps {
  items: DetailListItem[];
  emptyMessage?: string;
}
