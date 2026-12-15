import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./lighting-device-card.module.css";
import type { LightingDeviceCardViewProps } from "./lighting-device-card-view.types";

export const LightingDeviceCardView = ({
  probeOnly, probeCapability, onProbe,
  label,
  isSupported,
  unavailableReason,
  currentColor,
  currentColorLabel,
  currentBrightnessLabel,
  draftColor,
  draftBrightness,
  isDisabled,
  isPending,
  onColorChange,
  onBrightnessChange,
  onApply,
}: LightingDeviceCardViewProps): ReactElement => {
  const isInputDisabled = !isSupported || isDisabled;

  return (
    <PanelCardView title={label} label={probeOnly ? "Probe only" : "Static color"}>
      {probeCapability && (
        <>
          <p className={controls.hint}>An authorized probe writes the target selector and checks its response. It sends no color.</p>
          <button type="button" className={controls.button}
            disabled={isDisabled || !probeCapability.available} onClick={onProbe}>
            Probe {label}
          </button>
          {!probeCapability.available && <CapabilityNoticeView reason={probeCapability.reason} />}
        </>
      )}
      {probeOnly ? <CapabilityNoticeView reason={unavailableReason} /> : <>
      <div className={styles.current}>
        <span
          className={styles.swatch}
          style={currentColor ? { background: currentColor } : undefined}
          aria-hidden="true"
        />
        <div>
          <span>Current color: {currentColorLabel}</span>
          <span>Current brightness: {currentBrightnessLabel}</span>
        </div>
      </div>

      {!isSupported ? (
        <CapabilityNoticeView reason={unavailableReason} />
      ) : null}

      <label className={controls.field}>
        New color
        <input
          type="color"
          className={styles.colorInput}
          value={draftColor}
          disabled={isInputDisabled}
          onChange={(event) => onColorChange(event.target.value)}
        />
      </label>

      <label className={controls.field}>
        New brightness: {draftBrightness}%
        <input
          type="range"
          min={0}
          max={100}
          value={draftBrightness}
          disabled={isInputDisabled}
          onChange={(event) => onBrightnessChange(Number(event.target.value))}
        />
      </label>

      <button
        type="button"
        className={controls.buttonPrimary}
        disabled={isInputDisabled}
        onClick={onApply}
      >
        {isPending ? "Applying…" : `Apply to ${label}`}
      </button>
      </>}
    </PanelCardView>
  );
};
