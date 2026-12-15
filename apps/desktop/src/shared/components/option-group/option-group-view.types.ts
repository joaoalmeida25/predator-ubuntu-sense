export interface OptionGroupOption {
  id: string;
  label: string;
  isSelected: boolean;
  isPending: boolean;
}

export interface OptionGroupViewProps {
  ariaLabel: string;
  options: OptionGroupOption[];
  isDisabled: boolean;
  onSelect: (optionId: string) => void;
}
