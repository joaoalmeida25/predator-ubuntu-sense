export interface ChoiceGroupOption {
  value: string;
  label: string;
  isDisabled?: boolean;
}

export interface ChoiceGroupViewProps {
  // Unique on the page, since it groups the radio inputs.
  name: string;
  label: string;
  value: string;
  options: ChoiceGroupOption[];
  isDisabled?: boolean;
  emptyMessage?: string;
  onChange: (value: string) => void;
}
