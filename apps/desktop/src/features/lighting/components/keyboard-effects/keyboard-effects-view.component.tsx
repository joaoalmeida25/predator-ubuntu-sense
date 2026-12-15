import { getEffectLabel } from "../../../../shared/i18n/label.utils";
import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import { formatPercent } from "../../../../shared/utils/format.utils";
import styles from "./keyboard-effects.module.css";
import type { KeyboardEffectsViewProps } from "./keyboard-effects-view.types";

export const KeyboardEffectsView = ({
  i18n,
  capability,
  zones,
  effects,
  draft,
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
      <div className={styles.fields}>
        <label className={controls.field}>
          {i18n.t("common.color")}
          <input
            type="color"
            value={draft.color}
            disabled={isDisabled}
            onChange={(event) => onChange({ color: event.target.value })}
          />
        </label>
        <label className={controls.field}>
          {i18n.t("common.brightness")}: {i18n.number(draft.brightness / 100, { style: "percent" })}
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
        <label className={controls.field}>
          {i18n.t("lighting.zone")}
          <select
            className={controls.input}
            value={hasZone ? draft.zone : ""}
            disabled={isDisabled || zones.length === 0}
            onChange={(event) =>
              onChange({ zone: Number(event.target.value) })
            }
          >
            {!hasZone && <option value="" disabled>{i18n.t(zones.length ? "lighting.chooseZone" : "lighting.noZones")}</option>}
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {i18n.t("lighting.zoneName", { zone })}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={controls.button}
          disabled={isDisabled || !hasZone}
          onClick={onApplyZone}
        >
          {i18n.t(isZonePending ? "common.applying" : "lighting.applyZone", { zone: draft.zone })}
        </button>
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
          disabled={isDisabled || !hasEffect}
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
