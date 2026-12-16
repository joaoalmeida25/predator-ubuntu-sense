import { getEffectLabel } from "../../../../shared/i18n/label.utils";
import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import { formatPercent } from "../../../../shared/utils/format.utils";
import { LightingColorEditorView } from "../lighting-color-editor/lighting-color-editor-view.component";
import styles from "./keyboard-effects.module.css";
import type { KeyboardEffectsViewProps } from "./keyboard-effects-view.types";

export const KeyboardEffectsView = ({
  i18n,
  capability,
  zones,
  effects,
  draft,
  colorEditor,
  lastZone,
  lastEffect,
  isDisabled,
  hasZone,
  hasEffect,
  isZonePending,
  isEffectPending,
  onChange,
  onApplyZone,
  onApplyEffect,
}: KeyboardEffectsViewProps): ReactElement => {
  if (!capability.available) {
    return (
      <PanelCardView title={i18n.t("lighting.zonesEffects")}>
        <CapabilityNoticeView i18n={i18n} reason={capability.reason} />
      </PanelCardView>
    );
  }

  return (
    <PanelCardView title={i18n.t("lighting.zonesEffects")} label={i18n.t("lighting.keyboard")}>
      <LightingColorEditorView {...colorEditor} i18n={i18n} isDisabled={isDisabled} />
      <label className={`${controls.field} ${styles.brightness}`}>
        {i18n.t("lighting.hardwareBrightness")} · {i18n.number(draft.brightness / 100, { style: "percent" })}
        <input
          type="range"
          min={0}
          max={100}
          value={draft.brightness}
          disabled={isDisabled}
          onChange={(event) =>
            onChange({ brightness: Number(event.target.value) })
          }
        />
      </label>

      <div className={styles.section}>
        <div className={styles.zoneField} role="group" aria-label={i18n.t("lighting.zone")}>
          <span className={styles.zoneLabel}>{i18n.t("lighting.zone")}</span>
          <div className={styles.zones}>
            {zones.length === 0 ? (
              <span className={controls.hint}>{i18n.t("lighting.noZones")}</span>
            ) : null}
            {zones.map((zone) => (
              <button
                key={zone}
                type="button"
                className={styles.zoneButton}
                aria-pressed={hasZone && draft.zone === zone}
                title={i18n.t("lighting.zoneName", { zone })}
                aria-label={i18n.t("lighting.zoneName", { zone })}
                disabled={isDisabled}
                onClick={() => onChange({ zone })}
              >
                {zone}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className={controls.button}
          disabled={isDisabled || !hasZone || colorEditor.isHexInvalid}
          onClick={onApplyZone}
        >
          {i18n.t(isZonePending ? "common.applying" : "lighting.applyZone", { zone: draft.zone })}
        </button>
      </div>

      <div className={`${styles.fields} ${styles.section}`}>
        <label className={controls.field}>
          {i18n.t("lighting.effect")}
          <select
            className={controls.input}
            value={hasEffect ? draft.effect : ""}
            disabled={isDisabled || effects.length === 0}
            onChange={(event) => onChange({ effect: event.target.value })}
          >
            {!hasEffect && <option value="" disabled>{i18n.t(effects.length ? "lighting.chooseEffect" : "lighting.noEffects")}</option>}
            {effects.map((effect) => (
              <option key={effect} value={effect}>
                {getEffectLabel(i18n, effect)}
              </option>
            ))}
          </select>
        </label>
        <label className={controls.field}>
          {i18n.t("lighting.speed")}: {i18n.number(draft.speed)}
          <input
            type="range"
            min={1}
            max={9}
            value={draft.speed}
            disabled={isDisabled}
            onChange={(event) =>
              onChange({ speed: Number(event.target.value) })
            }
          />
        </label>
        {draft.effect === "wave" ? (
          <label className={controls.field}>
            {i18n.t("lighting.direction")}
            <select
              className={controls.input}
              value={draft.direction}
              disabled={isDisabled}
              onChange={(event) =>
                onChange({ direction: Number(event.target.value) })
              }
            >
              <option value={1}>{i18n.t("lighting.directionName", { direction: 1 })}</option>
              <option value={2}>{i18n.t("lighting.directionName", { direction: 2 })}</option>
            </select>
          </label>
        ) : null}
        <button
          type="button"
          className={controls.button}
          disabled={isDisabled || !hasEffect || colorEditor.isHexInvalid}
          onClick={onApplyEffect}
        >
          {i18n.t(isEffectPending ? "common.applying" : "lighting.applyEffect", { effect: getEffectLabel(i18n, draft.effect) })}
        </button>
      </div>
      {lastZone && (
        <p className={controls.hint}>
          {i18n.t("lighting.zoneName", { zone: draft.zone })} · {i18n.t("lighting.lastRequested", {
            color: lastZone.color,
            brightness: formatPercent(i18n, lastZone.brightness),
          })}
        </p>
      )}
      {lastEffect && (
        <p className={controls.hint}>
          {getEffectLabel(i18n, lastEffect.effect)} · {i18n.t("lighting.lastRequested", {
            color: lastEffect.color,
            brightness: formatPercent(i18n, lastEffect.brightness),
          })}
        </p>
      )}
      <p className={controls.hint}>
        {i18n.t("lighting.draftNote")}
      </p>
    </PanelCardView>
  );
};
