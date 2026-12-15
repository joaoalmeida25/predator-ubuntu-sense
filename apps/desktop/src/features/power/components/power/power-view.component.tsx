import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { MetricRingView } from "../../../../shared/components/metric-ring/metric-ring-view.component";
import { OptionGroupView } from "../../../../shared/components/option-group/option-group-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./power.module.css";
import type { PowerViewProps } from "./power-view.types";

export const PowerView = ({
  i18n,
  calibration,
  batteryMetric,
  acLabel,
  settings,
}: PowerViewProps): ReactElement => {
  return (
    <div className={styles.grid}>
      <PanelCardView title={i18n.t("metric.battery")}>
        <MetricRingView {...batteryMetric} />
        <p className={styles.ac}>{i18n.t("dashboard.ac")}: {acLabel}</p>
      </PanelCardView>

      <PanelCardView title={i18n.t("power.calibration")}>
        <p className={styles.state}>{i18n.t("power.currentState")}: {calibration.running === null
          ? i18n.t("common.notAvailable") : i18n.t(calibration.running ? "power.calibration.running" : "power.calibration.idle")}</p>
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
            <button className={controls.button} type="button"
              disabled={calibration.disabled || (!calibration.running && !calibration.confirmed)}
              onClick={calibration.onRequest}>
              {i18n.t(calibration.isPending ? "power.pending" : calibration.running ? "power.calibration.stop" : "power.calibration.start")}
            </button>
          </>
        )}
      </PanelCardView>

      {settings.map((setting) => (
        <PanelCardView key={setting.id} title={setting.title}>
          <p className={controls.hint}>{setting.description}</p>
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
        </PanelCardView>
      ))}
    </div>
  );
};
