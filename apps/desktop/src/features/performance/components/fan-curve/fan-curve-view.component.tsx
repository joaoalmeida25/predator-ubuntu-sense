import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./fan-curve.module.css";
import type { FanCurveViewProps } from "./fan-curve-view.types";

const toWholeNumber = (value: string): number => {
  return Math.max(0, Math.min(100, Math.trunc(Number(value)) || 0));
};

export const FanCurveView = ({
  capability,
  policyFields, previewCapability, onPreview,
  columns,
  errorMessage,
  isSaveDisabled,
  onSave,
  onReload,
}: FanCurveViewProps): ReactElement => {
  return (
    <details className={styles.panel}>
      <summary>Fan curve (configuration only)</summary>

      {!capability.available ? (
        <CapabilityNoticeView reason={capability.reason} />
      ) : null}

      <p className={controls.hint}>
        Every write needs authorization. Preview evaluates one sample without changing fan speeds.
        Use 2–8 increasing temperatures per fan and nondecreasing speeds ending at 100%.
      </p>
      <div className={styles.columns}>
        {policyFields.map((field) => (
          <label key={field.label} className={controls.field}>
            {field.label} · {field.value}
            <input type="range" min={field.min} max={field.max} value={field.value}
              onChange={(event) => field.onChange(Number(event.target.value))} />
          </label>
        ))}
      </div>

      {errorMessage ? (
        <div role="alert">
          <p className={controls.hint}>{errorMessage}</p>
          <button type="button" className={controls.button} onClick={onReload}>
            Reload saved curve
          </button>
        </div>
      ) : null}

      <div className={styles.columns}>
        {columns.map((column) => (
          <fieldset key={column.id} className={styles.column}>
            <legend>{column.label}</legend>
            {column.points.map((point, index) => (
              <div key={index} className={styles.point}>
                <label className={controls.field}>
                  °C
                  <input
                    type="number"
                    className={controls.input}
                    min={30}
                    max={90}
                    value={point.temperatureC}
                    onChange={(event) =>
                      column.onPointChange(index, {
                        temperatureC: toWholeNumber(event.target.value),
                      })
                    }
                  />
                </label>
                <label className={controls.field}>
                  Fan %
                  <input
                    type="number"
                    className={controls.input}
                    min={50}
                    max={100}
                    value={point.percent}
                    onChange={(event) =>
                      column.onPointChange(index, {
                        percent: toWholeNumber(event.target.value),
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  className={controls.button}
                  onClick={() => column.onRemove(index)}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className={controls.button}
              onClick={column.onAdd}
            >
              Add point
            </button>
          </fieldset>
        ))}
      </div>

      <button
        type="button"
        className={controls.buttonPrimary}
        disabled={isSaveDisabled}
        onClick={onSave}
      >
        Save curve
      </button>
      {previewCapability?.available && (
        <button type="button" className={controls.button} disabled={isSaveDisabled} onClick={onPreview}>
          Preview one sample
        </button>
      )}
    </details>
  );
};
