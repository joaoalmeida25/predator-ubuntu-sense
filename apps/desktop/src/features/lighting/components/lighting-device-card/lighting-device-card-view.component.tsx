import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./lighting-device-card.module.css";
import type { LightingDeviceCardViewProps } from "./lighting-device-card-view.types";

export const LightingDeviceCardView = ({
  i18n,
  probeOnly, probeCapability, onProbe, isProbePending,
  id,
  label,
  isSupported,
  unavailableReason,
  lastColor,
  lastBrightnessLabel,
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
    <PanelCardView title={label} label={i18n.t(probeOnly ? "lighting.probeOnly" : "lighting.staticOnly")}>
      {probeCapability && (
        <>
          <p className={controls.hint}>{i18n.t("lighting.probeHelp")}</p>
          <button type="button" className={controls.button}
            disabled={isDisabled || !probeCapability.available} onClick={onProbe}>
            {i18n.t(isProbePending ? "common.applying" : "lighting.probe", { device: label })}
          </button>
          {!probeCapability.available && <CapabilityNoticeView i18n={i18n} reason={probeCapability.reason} />}
        </>
      )}
      {probeOnly ? (
        <CapabilityNoticeView i18n={i18n} reason={unavailableReason} />
      ) : (
        <>
      <div className={styles.current}>
        <span
          className={styles.swatch}
          style={lastColor ? { background: lastColor } : undefined}
          aria-hidden="true"
        />
        <span>{lastColor
          ? i18n.t("lighting.lastRequested", { color: lastColor, brightness: lastBrightnessLabel })
          : i18n.t("lighting.currentUnknown")}</span>
      </div>

      {!isSupported ? (
        <CapabilityNoticeView i18n={i18n} reason={unavailableReason} />
      ) : null}

      <label className={controls.field}>
        {i18n.t("common.color")}
        <input
          type="color"
          className={styles.colorInput}
          value={draftColor}
          disabled={isInputDisabled}
          onChange={(event) => onColorChange(event.target.value)}
        />
      </label>

      <label className={controls.field}>
        {i18n.t("common.brightness")}: {i18n.number(draftBrightness / 100, { style: "percent" })}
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
        {i18n.t(isPending ? "common.applying" : id === "keyboard" ? "lighting.applyStatic" : "lighting.applyTo", { device: label })}
      </button>
        </>
      )}
    </PanelCardView>
  );
};
