import type { ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./preset-editor.module.css";
import type { PresetEditorViewProps } from "./preset-editor-view.types";

export const PresetEditorView = ({
  i18n,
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
    <PanelCardView isBoxed title={i18n.t(isExisting ? "presets.edit" : "presets.new")}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <label className={controls.field}>
          {i18n.t("presets.name")}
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
            {field.label} · {i18n.number(field.value)}
            <input type="range" value={field.value} min={field.min} max={field.max}
              onChange={(event) => field.onChange(Number(event.target.value))} />
          </label>
        ))}
        <fieldset className={styles.lighting}>
          <legend>{i18n.t("presets.section.lighting")}</legend>
          {lightingRows.length === 0 ? (
            <p className={controls.hint}>{i18n.t("lighting.noDevices")}</p>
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
                aria-label={i18n.t("presets.colorOf", { name: row.label })}
                value={row.color}
                disabled={!row.isIncluded}
                onChange={(event) => row.onColorChange(event.target.value)}
              />
              <input
                type="range"
                aria-label={i18n.t("presets.brightnessOf", { name: row.label })}
                min={0}
                max={100}
                value={row.brightness}
                disabled={!row.isIncluded}
                onChange={(event) =>
                  row.onBrightnessChange(Number(event.target.value))
                }
              />
              <span className={styles.brightness}>{i18n.number(row.brightness / 100, { style: "percent" })}</span>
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
            {isSaving ? i18n.t("common.saving") : i18n.t("presets.save")}
          </button>
          <button type="button" className={controls.button} onClick={onStartNew}>
            {i18n.t(isExisting ? "presets.cancelEdit" : "presets.clear")}
          </button>
        </div>
      </form>
    </PanelCardView>
  );
};
