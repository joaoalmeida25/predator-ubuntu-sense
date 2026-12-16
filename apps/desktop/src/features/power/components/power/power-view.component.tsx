import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { MetricRingView } from "../../../../shared/components/metric-ring/metric-ring-view.component";
import { OptionGroupView } from "../../../../shared/components/option-group/option-group-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./power.module.css";
import type { PowerViewProps } from "./power-view.types";

// Linear icons by setting id; unknown ids fall back to a neutral sliders glyph.
const SettingIcon = ({ id }: { id: string }): ReactElement => {
  let paths: ReactElement;

  switch (id) {
    case "batteryLimiter":
      paths = (
        <>
          <rect x="3" y="7" width="16" height="10" rx="2" />
          <path d="M21 10v4M7 10v4M11 10v4" />
        </>
      );
      break;
    case "bootSound":
      paths = (
        <>
          <path d="M4 9.5h3.5L12 6v12l-4.500-3.500H4Z" />
          <path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />
        </>
      );
      break;
    case "backlightTimeout":
      paths = (
        <>
          <circle cx="12" cy="12" r="8.500" />
          <path d="M12 7.500V12l3 2" />
        </>
      );
      break;
    case "lcdOverride":
      paths = (
        <>
          <rect x="3" y="4.500" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16.500V20" />
        </>
      );
      break;
    case "usbCharging":
      paths = (
        <>
          <path d="M12 3v14M12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 10l4-3v2.500M12 13l-4-3" />
          <circle cx="8" cy="9" r="1.200" />
        </>
      );
      break;
    default:
      paths = <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6" />;
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths}
    </svg>
  );
};

export const PowerView = ({
  i18n,
  calibration,
  batteryMetric,
  acLabel,
  settings,
}: PowerViewProps): ReactElement => {
  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <PanelCardView title={i18n.t("metric.battery")}>
          <div className={styles.battery}>
            <MetricRingView {...batteryMetric} />
            <p className={styles.ac}>
              <span>{i18n.t("dashboard.ac")}</span>
              <strong>{acLabel}</strong>
            </p>
          </div>
        </PanelCardView>

        <PanelCardView title={i18n.t("power.calibration")}>
          <p className={styles.state}>{i18n.t("power.currentState")}: <strong>{calibration.running === null
            ? i18n.t("common.notAvailable") : i18n.t(calibration.running ? "power.calibration.running" : "power.calibration.idle")}</strong></p>
          <p className={controls.hint}>
            {i18n.t("power.calibration.help")}
          </p>
          {!calibration.capability.available ? (
            <CapabilityNoticeView i18n={i18n} reason={calibration.capability.reason} />
          ) : (
            <>
              {calibration.running === false && (
                <label className={controls.checkRow}>
                  <input type="checkbox" checked={calibration.confirmed}
                    disabled={calibration.disabled}
                    onChange={(event) => calibration.onConfirm(event.target.checked)} />
                  {i18n.t("power.calibration.consent")}
                </label>
              )}
              <div className={controls.actionRow}>
                <button className={controls.button} type="button"
                  disabled={calibration.disabled || (!calibration.running && !calibration.confirmed)}
                  onClick={calibration.onRequest}>
                  {i18n.t(calibration.isPending ? "power.pending" : calibration.running ? "power.calibration.stop" : "power.calibration.start")}
                </button>
              </div>
            </>
          )}
        </PanelCardView>
      </div>

      <div className={styles.settings}>
        {settings.map((setting) => (
          <section key={setting.id} className={styles.row}>
            <div className={styles.info}>
              <span className={styles.settingIcon} aria-hidden="true">
                <SettingIcon id={setting.id} />
              </span>
              <div>
                <h2>{setting.title}</h2>
                <p className={controls.hint}>{setting.description}</p>
              </div>
            </div>
            <div className={styles.control}>
              <p className={styles.state}>
                {i18n.t("power.currentState")}: <strong>{setting.stateLabel}</strong>
              </p>
              {setting.capability.available ? (
                <OptionGroupView
                  ariaLabel={setting.title}
                  pendingLabel={i18n.t("power.pending")}
                  options={setting.options}
                  isDisabled={setting.isDisabled}
                  onSelect={setting.onSelect}
                />
              ) : (
                <CapabilityNoticeView i18n={i18n} reason={setting.capability.reason} />
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
