import type { ReactElement } from "react";

import styles from "./choice-group.module.css";
import type { ChoiceGroupViewProps } from "./choice-group-view.types";

// Real radio inputs, so the keyboard and screen readers work as expected.
export const ChoiceGroupView = ({
  name,
  label,
  value,
  options,
  isDisabled = false,
  emptyMessage,
  onChange,
}: ChoiceGroupViewProps): ReactElement => {
  return (
    <fieldset className={styles.group} disabled={isDisabled}>
      <legend>{label}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.isDisabled}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {options.length === 0 && emptyMessage ? (
        <p className={styles.empty}>{emptyMessage}</p>
      ) : null}
    </fieldset>
  );
};
