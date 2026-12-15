import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./keyboard-effects.module.css";
import type { KeyboardEffectsViewProps } from "./keyboard-effects-view.types";

export const KeyboardEffectsView = ({
  capability,
  zones,
  effects,
  draft,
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
      <PanelCardView title="Zones & effects">
        <CapabilityNoticeView reason={capability.reason} />
      </PanelCardView>
    );
  }

  return (
    <PanelCardView title="Zones & effects" label="Keyboard">
      <div className={styles.fields}>
        <label className={controls.field}>
          Color
          <input
            type="color"
            value={draft.color}
            disabled={isDisabled}
            onChange={(event) => onChange({ color: event.target.value })}
          />
        </label>
        <label className={controls.field}>
          Brightness: {draft.brightness}%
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
          Zone
          <select
            className={controls.input}
            value={hasZone ? draft.zone : ""}
            disabled={isDisabled || zones.length === 0}
            onChange={(event) =>
              onChange({ zone: Number(event.target.value) })
            }
          >
            {!hasZone && <option value="" disabled>Choose a zone</option>}
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                Zone {zone}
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
          {isZonePending ? "Applying…" : "Apply to zone"}
        </button>
        <label className={controls.field}>
          Effect
          <select
            className={controls.input}
            value={hasEffect ? draft.effect : ""}
            disabled={isDisabled || effects.length === 0}
            onChange={(event) => onChange({ effect: event.target.value })}
          >
            {!hasEffect && <option value="" disabled>Choose an effect</option>}
            {effects.map((effect) => (
              <option key={effect} value={effect}>
                {effect}
              </option>
            ))}
          </select>
        </label>
        <label className={controls.field}>
          Speed: {draft.speed}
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
            Direction
            <select
              className={controls.input}
              value={draft.direction}
              disabled={isDisabled}
              onChange={(event) =>
                onChange({ direction: Number(event.target.value) })
              }
            >
              <option value={1}>Direction 1</option>
              <option value={2}>Direction 2</option>
            </select>
          </label>
        ) : null}
        <button
          type="button"
          className={controls.button}
          disabled={isDisabled || !hasEffect}
          onClick={onApplyEffect}
        >
          {isEffectPending ? "Applying…" : "Apply effect"}
        </button>
      </div>
      <p className={controls.hint}>
        The keyboard reports no state. Check the result on the device.
      </p>
    </PanelCardView>
  );
};
