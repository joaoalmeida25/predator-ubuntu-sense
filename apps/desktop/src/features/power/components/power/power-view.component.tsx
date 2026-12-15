import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import { MetricRingView } from "../../../../shared/components/metric-ring/metric-ring-view.component";
import { OptionGroupView } from "../../../../shared/components/option-group/option-group-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./power.module.css";
import type { PowerViewProps } from "./power-view.types";

export const PowerView = ({
  calibration,
  batteryMetric,
  acLabel,
  settings,
}: PowerViewProps): ReactElement => {
  return (
    <div className={styles.grid}>
      <PanelCardView title="Battery">
        <MetricRingView {...batteryMetric} />
        <p className={styles.ac}>AC adapter: {acLabel}</p>
      </PanelCardView>

      <PanelCardView title="Battery calibration">
        <p className={styles.state}>Reported state: {calibration.running === null
          ? "Not available" : calibration.running ? "Running" : "Idle"}</p>
        <p className={controls.hint}>
          Keep AC connected throughout the full cycle. The app does not supervise it.
          Starting requires confirmed AC power and the limiter off.
        </p>
        {!calibration.capability.available ? (
          <CapabilityNoticeView reason={calibration.capability.reason} />
        ) : (
          <>
            {calibration.running === false && (
              <label className={controls.checkRow}>
                <input type="checkbox" checked={calibration.confirmed}
                  disabled={calibration.disabled}
                  onChange={(event) => calibration.onConfirm(event.target.checked)} />
                I understand and want to start a full cycle.
              </label>
            )}
            <button className={controls.button} type="button"
              disabled={calibration.disabled || (!calibration.running && !calibration.confirmed)}
              onClick={calibration.onRequest}>
              {calibration.running ? "Stop calibration" : "Start calibration"}
            </button>
          </>
        )}
      </PanelCardView>

      {settings.map((setting) => (
        <PanelCardView key={setting.id} title={setting.title}>
          <p className={controls.hint}>{setting.description}</p>
          <p className={styles.state}>
            Current state: <strong>{setting.stateLabel}</strong>
          </p>
          {setting.capability.available ? (
            <OptionGroupView
              ariaLabel={setting.title}
              options={setting.options}
              isDisabled={setting.isDisabled}
              onSelect={setting.onSelect}
            />
          ) : (
            <CapabilityNoticeView reason={setting.capability.reason} />
          )}
        </PanelCardView>
      ))}
    </div>
  );
};
