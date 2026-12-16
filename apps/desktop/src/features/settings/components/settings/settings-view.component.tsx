import { TechnicalTextView } from "../../../../shared/components/technical-text/technical-text-view.component";
import { describeTechnical } from "../../../../shared/i18n/technical-message.utils";
import { normalizeLanguage } from "../../../../shared/i18n/locale.utils";
import type { ReactElement } from "react";

import { DetailListView } from "../../../../shared/components/detail-list/detail-list-view.component";
import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import styles from "./settings.module.css";
import type { SettingsViewProps } from "./settings-view.types";

export const SettingsView = ({
  i18n,
  desktopActive, desktopWorking, desktopBusy, desktopError, onAuthorize,
  sessionStatus, sessionError, sessionBusy, onLaunchChange, onClearReview, onReloadSession,
  canObserve, observing, onObserve, held, recoveryLines,
  intervalValue, language, onLanguageChange, capabilitySummary,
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
        <PanelCardView title={i18n.t("settings.preferences")}>
          {preferencesError ? (
            <div role="alert">
              <p className={styles.error}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, preferencesError)} showOriginal={false} /></p>
              <button
                type="button"
                className={controls.button}
                onClick={onReloadPreferences}
              >
                {i18n.t("common.retry")}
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
              {i18n.t("settings.language")}
              <select className={controls.input} value={language}
                onChange={(event) => onLanguageChange(normalizeLanguage(event.target.value))}>
                <option value="system">{i18n.t("settings.language.system")}</option>
                <option value="pt-BR" lang="pt-BR">Português (Brasil)</option>
                <option value="en-US" lang="en-US">English (US)</option>
                <option value="es-ES" lang="es-ES">Español (España)</option>
              </select>
            </label>
            <label className={controls.field}>
              {i18n.t("settings.interval")}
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
              {isSaving ? i18n.t("common.saving") : i18n.t("settings.save")}
            </button>
          </form>
        </PanelCardView>

        <PanelCardView title={i18n.t("settings.session")}>
          <p className={controls.hint} role="status">
            {i18n.t(desktopWorking ? "settings.controlsBusy" : desktopActive ? "settings.controlsActive" : "settings.controlsClosed")}
          </p>
          {!desktopActive && (
            <button type="button" className={controls.button} disabled={desktopBusy} onClick={onAuthorize}>
              {i18n.t("settings.authorizeControls")}
            </button>
          )}
          {desktopError && !desktopActive && (
            <p role="alert" className={styles.error}>
              <TechnicalTextView i18n={i18n} message={describeTechnical(i18n, desktopError)} showOriginal={false} />
            </p>
          )}
          <label className={controls.checkRow}>
            <input type="checkbox" checked={sessionStatus?.launch ?? false}
              disabled={sessionBusy || !sessionStatus?.enabled}
              onChange={(event) => onLaunchChange(event.target.checked)} />
            {i18n.t("settings.launch")}
          </label>
          <p className={controls.hint}>
            {sessionStatus?.enabled ? i18n.t("settings.launchHelp") : i18n.t("settings.launchDisabled")}
          </p>
          <p className={controls.hint}>
            {sessionStatus?.reviewEnabled
              ? i18n.t("settings.reminderHelp")
              : i18n.t("settings.reminderDisabled")}
          </p>
          {sessionStatus?.review.approved && (
            <>
              <p className={controls.hint}>
                {i18n.t("settings.reminderState", {
                  name: sessionStatus.review.approved.name,
                  login: { key: sessionStatus.review.login ? "common.on" : "common.off" },
                  resume: { key: sessionStatus.review.resume ? "common.on" : "common.off" },
                  monitor: { key: sessionStatus.watching ? "common.on" : "common.off" },
                })}
              </p>
              <button type="button" className={controls.button} disabled={sessionBusy}
                onClick={onClearReview}>{i18n.t("settings.reminderForget")}</button>
            </>
          )}
          {sessionError && (
            <>
              <p role="alert" className={styles.error}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, sessionError)} showOriginal={false} /></p>
              <button type="button" className={controls.button} disabled={sessionBusy}
                onClick={onReloadSession}>{i18n.t("settings.sessionReload")}</button>
            </>
          )}
        </PanelCardView>
        <PanelCardView title={i18n.t("settings.modeKey")}>
          <p className={controls.hint}>{i18n.t("settings.modeKeyHelp")}</p>
          <button type="button" className={controls.button} disabled={!canObserve} onClick={onObserve}>
            {observing ? i18n.t("settings.observing") : i18n.t("settings.observe")}
          </button>
        </PanelCardView>
        <PanelCardView title={i18n.t("settings.about")}>
          <DetailListView
            emptyMessage={i18n.t("common.notReported")}
            items={[{ id: "version", label: i18n.t("settings.version"), value: appVersion }]}
          />
          <p className={controls.hint}>
            {i18n.t("settings.aboutText")}
          </p>
        </PanelCardView>
      </div>

      <div className={styles.column}>
        <PanelCardView title={i18n.t("settings.capabilities")} label={capabilitySummary}>
          <p className={controls.hint}>{i18n.t("settings.capabilityNote")}</p>
          {capabilityItems.length === 0 ? (
            <p className={controls.hint}>{i18n.t("common.notReported")}</p>
          ) : (
            <ul className={styles.capabilities}>
              {capabilityItems.map((item) => (
                <li className={styles.capabilityRow} key={item.id}>
                  <div className={styles.capabilityInfo}>
                    <span>{item.label}</span>
                    {!item.available ? <p>{item.value}</p> : null}
                  </div>
                  <span className={item.available ? styles.available : styles.unavailable}>
                    {i18n.t(item.available ? "common.available" : "common.unavailable")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </PanelCardView>
      </div>

      <div className={styles.column}>
        {(held || recoveryLines.length > 0) && (
          <PanelCardView title={i18n.t("settings.recovery")}>
            {held && <p role="alert">{i18n.t("settings.recoveryHeld")}</p>}
            <ol className={styles.diagnostics}>
              {recoveryLines.map((line) => <li key={line}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, line)} showOriginal /></li>)}
            </ol>
          </PanelCardView>
        )}
        <details className={styles.advanced}>
          <summary>{i18n.t("settings.advanced")}</summary>
          <p className={controls.hint}>{i18n.t("settings.advancedHelp")}</p>
          <PanelCardView title={i18n.t("settings.runtime")}>
            <DetailListView
              items={runtimeItems}
              emptyMessage={i18n.t("common.notReported")}
            />
          </PanelCardView>
          <PanelCardView title={i18n.t("settings.messages")}>
            {diagnostics.length > 0 ? (
              <ul className={styles.diagnostics}>
                {diagnostics.map((line, index) => (
                  <li key={`${index}-${line}`}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, line)} showOriginal /></li>
                ))}
              </ul>
            ) : (
              <p className={controls.hint}>{i18n.t("settings.noMessages")}</p>
            )}

            <div className={controls.actionRow}>
              <button
                type="button"
                className={controls.buttonPrimary}
                onClick={onCopyReport}
              >
                {i18n.t("settings.copy")}
              </button>
              <button
                type="button"
                className={controls.button}
                onClick={onRefresh}
                disabled={isRefreshing}
              >
                {isRefreshing ? i18n.t("common.refreshing") : i18n.t("common.refresh")}
              </button>
            </div>
            <p className={controls.hint} role="status">
              {copyStatus === "copied" ? i18n.t("settings.copied") : null}
              {copyStatus === "failed"
                ? i18n.t("settings.copyFailed")
                : null}
            </p>
            <textarea
              className={`${controls.input} ${styles.report}`}
              aria-label={i18n.t("settings.report")}
              readOnly
              value={report}
            />
            <p className={controls.hint}>{i18n.t("settings.reportHelp")}</p>

            {rawStatusError ? (
              <p className={styles.error} role="alert">
                <TechnicalTextView i18n={i18n} message={describeTechnical(i18n, rawStatusError)} showOriginal={true} />
              </p>
            ) : null}
            {rawStatus ? (
              <details className={styles.raw}>
                <summary>{i18n.t("settings.raw")}</summary>
                <pre>{rawStatus.systemStatus}</pre>
                <pre>{rawStatus.driverStatus}</pre>
                <pre>{rawStatus.hotkey}</pre>
                <pre>{rawStatus.display}</pre>
              </details>
            ) : null}
          </PanelCardView>
        </details>
      </div>
    </div>
  );
};
