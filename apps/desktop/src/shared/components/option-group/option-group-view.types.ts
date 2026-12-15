export interface OptionGroupOption {
  id: string;
  label: string;
  isSelected: boolean;
  isPending: boolean;
}

// Each option runs an action at once. Use a choice group to fill in a form.
export interface OptionGroupViewProps {
  ariaLabel: string;
  pendingLabel: string;
  options: OptionGroupOption[];
  isDisabled: boolean;
  onSelect: (optionId: string) => void;
}
