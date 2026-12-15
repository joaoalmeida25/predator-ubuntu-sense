import { TechnicalTextView } from "../../../../shared/components/technical-text/technical-text-view.component";
import { describeTechnical } from "../../../../shared/i18n/technical-message.utils";
import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./fan-curve.module.css";
import type { FanCurveViewProps } from "./fan-curve-view.types";

const toWholeNumber = (value: string): number => {
  return Math.max(0, Math.min(100, Math.trunc(Number(value)) || 0));
};

export const FanCurveView = ({
  i18n,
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
      <summary>{i18n.t("curve.title")}</summary>

      {!capability.available ? (
        <CapabilityNoticeView i18n={i18n} reason={capability.reason} />
      ) : null}

      <p className={controls.hint}>
        {i18n.t("curve.help")}
      </p>
      <div className={styles.columns}>
        {policyFields.map((field) => (
          <label key={field.label} className={controls.field}>
            {field.label} · {i18n.number(field.value)}
            <input type="range" min={field.min} max={field.max} value={field.value}
              onChange={(event) => field.onChange(Number(event.target.value))} />
          </label>
        ))}
      </div>

      {errorMessage ? (
        <div role="alert">
          <p className={controls.hint}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, errorMessage)} /></p>
          <button type="button" className={controls.button} onClick={onReload}>
            {i18n.t("curve.reload")}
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
                  {i18n.t("curve.temperature")}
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
                  {i18n.t("curve.percent")}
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
                  {i18n.t("curve.remove")}
                </button>
              </div>
            ))}
            <button
              type="button"
              className={controls.button}
              onClick={column.onAdd}
            >
              {i18n.t("curve.add")}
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
        {i18n.t("curve.save")}
      </button>
      {previewCapability?.available && (
        <button type="button" className={controls.button} disabled={isSaveDisabled} onClick={onPreview}>
          {i18n.t("curve.preview")}
        </button>
      )}
    </details>
  );
};
