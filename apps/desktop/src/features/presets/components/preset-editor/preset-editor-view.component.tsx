import type { ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./preset-editor.module.css";
import type { PresetEditorViewProps } from "./preset-editor-view.types";

export const PresetEditorView = ({
  isExisting,
  name,
  selectFields,
  sliders,
  curveSummary,
  lightingRows,
  validationMessage,
  isSaving,
  isBusy,
  isSaveBlocked,
  onNameChange,
  onSave,
  onStartNew,
}: PresetEditorViewProps): ReactElement => {
  return (
    <PanelCardView title={isExisting ? "Edit Preset" : "New Preset"}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <label className={controls.field}>
          Name
          <input
            type="text"
            className={controls.input}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </label>

        <div className={styles.fieldGrid}>
          {selectFields.map((field) => (
            <label key={field.id} className={controls.field}>
              {field.label}
              <select
                className={controls.input}
                value={field.value}
                onChange={(event) => field.onChange(event.target.value)}
              >
                {field.options.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={option.isDisabled}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        {curveSummary && <p className={controls.hint}>{curveSummary}</p>}
        {sliders.map((field) => (
          <label key={field.label} className={controls.field}>
            {field.label} · {field.value}
            <input type="range" value={field.value} min={field.min} max={field.max}
              onChange={(event) => field.onChange(Number(event.target.value))} />
          </label>
        ))}
        <fieldset className={styles.lighting}>
          <legend>Lighting</legend>
          {lightingRows.length === 0 ? (
            <p className={controls.hint}>No lighting devices reported.</p>
          ) : null}
          {lightingRows.map((row) => (
            <div key={row.deviceId} className={styles.lightingRow}>
              <label className={controls.checkRow}>
                <input
                  type="checkbox"
                  checked={row.isIncluded}
                  disabled={!row.canToggle}
                  onChange={(event) =>
                    row.onIncludedChange(event.target.checked)
                  }
                />
                <span>
                  {row.label}
                  {row.note ? (
                    <small className={styles.note}>{row.note}</small>
                  ) : null}
                </span>
              </label>
              <input
                type="color"
                aria-label={`${row.label} color`}
                value={row.color}
                disabled={!row.isIncluded}
                onChange={(event) => row.onColorChange(event.target.value)}
              />
              <input
                type="range"
                aria-label={`${row.label} brightness`}
                min={0}
                max={100}
                value={row.brightness}
                disabled={!row.isIncluded}
                onChange={(event) =>
                  row.onBrightnessChange(Number(event.target.value))
                }
              />
              <span className={styles.brightness}>{row.brightness}%</span>
            </div>
          ))}
        </fieldset>

        {validationMessage ? (
          <p className={controls.hint}>{validationMessage}</p>
        ) : null}

        <div className={controls.actionRow}>
          <button
            type="submit"
            className={controls.buttonPrimary}
            disabled={isBusy || isSaveBlocked || validationMessage !== null}
          >
            {isSaving ? "Saving…" : "Save preset"}
          </button>
          <button type="button" className={controls.button} onClick={onStartNew}>
            New preset
          </button>
        </div>
      </form>
    </PanelCardView>
  );
};
