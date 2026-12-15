import type { ReactElement } from "react";

import controls from "../../../../shared/styles/controls.module.css";
import { hexToRgb } from "../../utils/lighting-color.utils";
import type { LightingColorEditorViewProps } from "./lighting-color-editor-view.types";
import styles from "./lighting-color-editor.module.css";

const swatches = [
  ["#ff0000", "lighting.swatch.red"],
  ["#00ff00", "lighting.swatch.green"],
  ["#0000ff", "lighting.swatch.blue"],
  ["#ffffff", "lighting.swatch.white"],
  ["#00ffff", "lighting.swatch.cyan"],
  ["#ff00ff", "lighting.swatch.magenta"],
  ["#ffff00", "lighting.swatch.yellow"],
  ["#9000ff", "lighting.swatch.purple"],
] as const;

const channels = [
  { key: "hue", label: "lighting.hue", max: 360 },
  { key: "saturation", label: "lighting.saturation", max: 100 },
  { key: "value", label: "lighting.value", max: 100 },
] as const;

export const LightingColorEditorView = ({
  i18n,
  isDisabled,
  color,
  hsv,
  hexInput,
  isHexInvalid,
  canVivid,
  canUndoVivid,
  onHexChange,
  onHexBlur,
  onHsvChange,
  onSwatch,
  onVivid,
}: LightingColorEditorViewProps): ReactElement => {
  const rgb = `RGB(${hexToRgb(color).join(", ")})`;

  return (
    <fieldset className={styles.editor} disabled={isDisabled} aria-label={i18n.t("common.color")}>
      <div className={styles.hexRow}>
        <span className={styles.preview} style={{ backgroundColor: color }} role="img" aria-label={rgb} title={rgb} />
        <input
          type="text"
          className={`${controls.input} ${styles.hex}`}
          aria-label={i18n.t("lighting.hexColor")}
          aria-invalid={isHexInvalid}
          value={hexInput}
          spellCheck={false}
          onChange={(event) => onHexChange(event.target.value)}
          onBlur={onHexBlur}
        />
        <button
          type="button"
          className={controls.button}
          disabled={!canVivid && !canUndoVivid}
          onClick={onVivid}
        >
          {i18n.t(canUndoVivid ? "lighting.undoVivid" : "lighting.vivid")}
        </button>
      </div>
      {isHexInvalid && <p className={controls.error} role="status">{i18n.t("lighting.invalidHex")}</p>}

      <div className={styles.channels}>
        {channels.map(({ key, label, max }) => {
          const valueLabel = key === "hue"
            ? `${i18n.number(hsv[key], { maximumFractionDigits: 1 })}°`
            : i18n.number(hsv[key] / 100, { style: "percent", maximumFractionDigits: 1 });

          return (
            <label className={controls.field} key={key}>
              <span className={styles.channelLabel}>
                {i18n.t(label)} <strong aria-hidden="true">{valueLabel}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={max}
                step="any"
                value={hsv[key]}
                aria-valuetext={valueLabel}
                onChange={(event) => onHsvChange(key, Number(event.target.value))}
              />
            </label>
          );
        })}
      </div>

      <div className={styles.swatches} role="group" aria-label={i18n.t("lighting.swatches")}>
        {swatches.map(([hex, label]) => {
          const name = `${i18n.t(label)} ${hex.toUpperCase()}`;

          return (
            <button
              key={hex}
              type="button"
              className={styles.swatch}
              style={{ backgroundColor: hex }}
              aria-label={name}
              aria-pressed={color === hex}
              title={name}
              onClick={() => onSwatch(hex)}
            />
          );
        })}
      </div>
    </fieldset>
  );
};
