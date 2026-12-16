import { TechnicalTextView } from "../../../../shared/components/technical-text/technical-text-view.component";
import { getFeatureLabel } from "../../../../shared/i18n/label.utils";
import { describeTechnical } from "../../../../shared/i18n/technical-message.utils";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactElement } from "react";

import { PanelCardView } from "../../../../shared/components/panel-card/panel-card-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import type { PresetApplyStep } from "../../../../shared/types/preset.type";
import {
  isMutationUncertainMessage,
  SKIPPED_PREFIX,
} from "../../../../shared/utils/backend-error.utils";
import styles from "./presets.module.css";
import type { PresetsViewProps } from "./presets-view.types";

const getStepOutcome = (i18n: Translator, step: PresetApplyStep): string => {
  if (step.success) {
    return i18n.t("presets.outcome.applied");
  }

  if (step.message.startsWith("UNSUPPORTED:")) return i18n.t("presets.outcome.unsupported");

  if (isMutationUncertainMessage(step.message)) {
    return i18n.t("presets.outcome.unknown");
  }

  return step.message.startsWith(SKIPPED_PREFIX) ? i18n.t("presets.outcome.skipped") : i18n.t("presets.outcome.failed");
};

export const PresetsView = ({
  i18n,
  items,
  isLoading,
  loadError,
  notice,
  applyReport,
  isDeleteDisabled,
  isStorageUncertain,
  editor,
  onReload,
  onDismissNotice,
  onDismissReport,
}: PresetsViewProps): ReactElement => {
  return (
    <div className={styles.grid}>
      <div className={styles.column}>
        <PanelCardView title={i18n.t("presets.saved")}>
          {loadError ? (
            <div role="alert">
              <p className={styles.error}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, loadError)} /></p>
              {items.length > 0 ? (
                <p className={styles.warning}>
                  {i18n.t("presets.listStale")}
                </p>
              ) : null}
              <button type="button" className={controls.button} onClick={onReload}>
                {i18n.t("common.retry")}
              </button>
            </div>
          ) : null}
          {isStorageUncertain ? (
            <p className={styles.warning} role="alert">
              {i18n.t("presets.unconfirmed")}
            </p>
          ) : null}
          {notice ? (
            <div role="alert">
              <p className={styles.warning}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, notice)} /></p>
              <button
                type="button"
                className={controls.button}
                onClick={onDismissNotice}
              >
                {i18n.t("common.dismiss")}
              </button>
            </div>
          ) : null}
          {isLoading ? <p className={controls.hint}>{i18n.t("presets.loading")}</p> : null}
          {!isLoading && !loadError && items.length === 0 ? (
            <div className={styles.empty}>
              <svg
                className={styles.emptyIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m12 4 8 4.200-8 4.200-8-4.200Z" />
                <path d="m4 12.400 8 4.200 8-4.200" />
                <path d="m4 16.400 8 4.200 8-4.200" />
              </svg>
              <p>{i18n.t("presets.empty")}</p>
            </div>
          ) : null}

          <ul className={styles.list}>
            {items.map((item) => (
              <li key={item.id} className={styles.item}>
                <strong>{item.name}</strong>
                <p className={controls.hint}>{item.summary}</p>
                {item.warning ? (
                  <p className={styles.warning}>{item.warning}</p>
                ) : null}
                {item.reminders && (
                  <details>
                    <summary>{i18n.t("presets.reminder")}</summary>
                    <p className={controls.hint}>
                      {i18n.t("presets.reminderHelp")}
                    </p>
                    <div className={controls.actionRow}>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled || !item.reminders.launch}
                        onClick={() => item.reminders?.approve(true, false)}>{i18n.t("presets.reminderLogin")}</button>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled}
                        onClick={() => item.reminders?.approve(false, true)}>{i18n.t("presets.reminderResume")}</button>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled || !item.reminders.launch}
                        onClick={() => item.reminders?.approve(true, true)}>{i18n.t("presets.reminderBoth")}</button>
                    </div>
                  </details>
                )}
                {item.isReviewRequired ? (
                  <div className={controls.actionRow}>
                    <span className={styles.warning}>
                      {i18n.t("presets.changed")}
                    </span>
                    <button
                      type="button"
                      className={controls.button}
                      aria-label={i18n.t("presets.reviewNamed", { name: item.name })}
                      disabled={item.isReviewDisabled}
                      onClick={item.onConfirmReview}
                    >
                      {i18n.t("presets.reviewed")}
                    </button>
                  </div>
                ) : null}
                <div className={controls.actionRow}>
                  <button
                    type="button"
                    className={controls.buttonPrimary}
                    aria-label={i18n.t("presets.applyNamed", { action: item.applyLabel, name: item.name })}
                    disabled={item.isApplyDisabled}
                    onClick={item.onApply}
                  >
                    {item.isApplying ? i18n.t("common.applying") : item.applyLabel}
                  </button>
                  <button
                    type="button"
                    className={controls.button}
                    aria-label={i18n.t("presets.editNamed", { name: item.name })}
                    onClick={item.onEdit}
                  >
                    {i18n.t("presets.editAction")}
                  </button>
                  {item.isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        className={controls.buttonDanger}
                        disabled={isDeleteDisabled}
                        onClick={item.onConfirmDelete}
                      >
                        {item.isDeleting ? i18n.t("presets.deleting") : i18n.t("presets.confirmDelete")}
                      </button>
                      <button
                        type="button"
                        className={controls.button}
                        onClick={item.onCancelDelete}
                      >
                        {i18n.t("common.cancel")}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={controls.buttonDanger}
                      aria-label={i18n.t("presets.deleteNamed", { name: item.name })}
                      disabled={isDeleteDisabled}
                      onClick={item.onRequestDelete}
                    >
                      {i18n.t("presets.delete")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </PanelCardView>

        {applyReport ? (
          <PanelCardView title={i18n.t("presets.lastApply")} label={applyReport.presetName}>
            {applyReport.error ? (
              <p className={styles.error}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, applyReport.error)} /></p>
            ) : null}
            {applyReport.result ? (
              <>
                <p className={controls.hint}><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, applyReport.result.message)} /></p>
                <ul className={styles.steps}>
                  {applyReport.result.steps.map((step, index) => (
                    <li
                      key={`${step.feature}-${index}`}
                      className={step.success ? styles.success : styles.failure}
                    >
                      <strong>
                        {getStepOutcome(i18n, step)}: {getFeatureLabel(i18n, step.feature)}
                      </strong>
                      <span><TechnicalTextView i18n={i18n} message={describeTechnical(i18n, step.message)} /></span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <div className={controls.actionRow}>
              <button
                type="button"
                className={controls.button}
                onClick={onDismissReport}
              >
                {i18n.t("presets.dismissReport")}
              </button>
            </div>
          </PanelCardView>
        ) : null}
      </div>

      <div className={styles.column}>{editor}</div>
    </div>
  );
};
