import type { ReactElement } from "react";

import styles from "./option-group.module.css";
import type { OptionGroupViewProps } from "./option-group-view.types";

export const OptionGroupView = ({
  ariaLabel,
  pendingLabel,
  options,
  isDisabled,
  onSelect,
}: OptionGroupViewProps): ReactElement => {
  return (
    <div className={styles.group} role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={option.isSelected ? styles.optionSelected : styles.option}
          aria-pressed={option.isSelected}
          aria-busy={option.isPending}
          disabled={isDisabled || option.isSelected}
          onClick={() => onSelect(option.id)}
        >
          {option.isPending ? pendingLabel : option.label}
        </button>
      ))}
    </div>
  );
};
