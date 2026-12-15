import type { ReactElement } from "react";

import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./settings.module.css";
import type { SettingsViewProps } from "./settings-view.types";

export const SettingsView = ({
  sessionStatus, sessionError, sessionBusy, onLaunchChange, onClearReview, onReloadSession,
  canObserve, observing, onObserve, held, recoveryLines,
  intervalValue,
  minInterval,
  maxInterval,
  validationMessage,
  preferencesError,
  isSaveDisabled,
  isSaving,
  appVersion,
  runtimeItems,
  capabilityItems,
  diagnostics,
  rawStatus,
  rawStatusError,
  report,
  copyStatus,
  isRefreshing,
  onIntervalChange,
  onSave,
  onReloadPreferences,
  onRefresh,
  onCopyReport,
}: SettingsViewProps): ReactElement => {
  return (
    <div className={styles.grid}>
      <div className={styles.column}>
        <PanelCardView title="Preferences">
          {preferencesError ? (
            <div role="alert">
              <p className={styles.error}>{preferencesError}</p>
              <button
                type="button"
                className={controls.button}
                onClick={onReloadPreferences}
              >
                Retry
              </button>
            </div>
          ) : null}

          <form
            className={styles.form}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onSave();
            }}
          >
            <label className={controls.field}>
              Refresh interval (seconds)
              <input
                type="number"
                className={controls.input}
                min={minInterval}
                max={maxInterval}
                step={1}
                value={intervalValue}
                aria-invalid={validationMessage !== null}
                onChange={(event) => onIntervalChange(event.target.value)}
              />
            </label>
            {validationMessage ? (
              <p className={styles.error}>{validationMessage}</p>
            ) : null}

            <button
              type="submit"
              className={controls.buttonPrimary}
              disabled={isSaveDisabled}
            >
              {isSaving ? "Saving…" : "Save preferences"}
            </button>
          </form>
        </PanelCardView>

        <PanelCardView title="Session">
          <label className={controls.checkRow}>
            <input type="checkbox" checked={sessionStatus?.launch ?? false}
              disabled={sessionBusy || !sessionStatus?.enabled}
              onChange={(event) => onLaunchChange(event.target.checked)} />
            Launch the app at login
          </label>
          <p className={controls.hint}>
            {sessionStatus?.enabled ? "Launch only. No settings are applied." : "Login launch is disabled in this build."}
          </p>
          <p className={controls.hint}>
            {sessionStatus?.reviewEnabled
              ? "Approve a review reminder in Presets. Only profiles, limiter, boot sound and backlight timeout are eligible."
              : "Session reminders are disabled in this build."}
          </p>
          {sessionStatus?.review.approved && (
            <>
              <p className={controls.hint}>
                {sessionStatus.review.approved.name} · Login reminder {sessionStatus.review.login ? "on" : "off"}
                {" · "}Resume reminder {sessionStatus.review.resume ? "on" : "off"}
                {" · "}Monitor {sessionStatus.watching ? "started" : "off"}
              </p>
              <button type="button" className={controls.button} disabled={sessionBusy}
                onClick={onClearReview}>Forget approval and stop reminders</button>
            </>
          )}
          {sessionError && (
            <>
              <p role="alert" className={styles.error}>{sessionError}</p>
              <button type="button" className={controls.button} disabled={sessionBusy}
                onClick={onReloadSession}>Reload session state</button>
            </>
          )}
        </PanelCardView>
        <PanelCardView title="Mode key">
          <p className={controls.hint}>Requires existing read access to the dedicated Acer EC device. Press the mode key during observation. No profile is requested.</p>
          <button type="button" className={controls.button} disabled={!canObserve} onClick={onObserve}>
            {observing ? "Listening for mode key…" : "Observe for 3 seconds"}
          </button>
        </PanelCardView>
        <PanelCardView title="About">
          <DetailListView
            items={[{ id: "version", label: "Version", value: appVersion }]}
          />
          <p className={controls.hint}>
            Unofficial control center for Acer Predator laptops.
          </p>
        </PanelCardView>
      </div>

      <div className={styles.column}>
        <PanelCardView title="Capabilities">
          <DetailListView
            items={capabilityItems}
            emptyMessage="Capabilities not available."
          />
        </PanelCardView>
        <PanelCardView title="Runtime">
          <DetailListView
            items={runtimeItems}
            emptyMessage="Runtime state not available."
          />
        </PanelCardView>
      </div>

      <div className={styles.column}>
        {(held || recoveryLines.length > 0) && (
          <PanelCardView title="Recovery guidance">
            {held && <p role="alert">Stop writes. Ask an administrator to verify the hold status and reconcile any pending request. Even automatic fan mode and calibration stop are blocked.</p>}
            <ol className={styles.diagnostics}>
              {recoveryLines.map((line) => <li key={line}>{line}</li>)}
            </ol>
          </PanelCardView>
        )}
        <PanelCardView title="Diagnostics">
          {diagnostics.length > 0 ? (
            <ul className={styles.diagnostics}>
              {diagnostics.map((line, index) => (
                <li key={`${index}-${line}`}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className={controls.hint}>No diagnostics reported.</p>
          )}

          <div className={controls.actionRow}>
            <button
              type="button"
              className={controls.buttonPrimary}
              onClick={onCopyReport}
            >
              Copy report
            </button>
            <button
              type="button"
              className={controls.button}
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              {isRefreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          <p className={controls.hint} role="status">
            {copyStatus === "copied" ? "Report copied." : null}
            {copyStatus === "failed"
              ? "Copy failed. Select the report text below and copy it manually."
              : null}
          </p>
          <textarea
            className={`${controls.input} ${styles.report}`}
            aria-label="Diagnostics report"
            readOnly
            value={report}
          />
          <p className={controls.hint}>Review the report before sharing it.</p>

          {rawStatusError ? (
            <p className={styles.error} role="alert">
              {rawStatusError}
            </p>
          ) : null}
          {rawStatus ? (
            <details className={styles.raw}>
              <summary>Raw status output</summary>
              <pre>{rawStatus.systemStatus}</pre>
              <pre>{rawStatus.driverStatus}</pre>
              <pre>{rawStatus.hotkey}</pre>
              <pre>{rawStatus.display}</pre>
            </details>
          ) : null}
        </PanelCardView>
      </div>
    </div>
  );
};
