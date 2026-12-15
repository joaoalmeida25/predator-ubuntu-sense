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

const getStepOutcome = (step: PresetApplyStep): string => {
  if (step.success) {
    return "Applied";
  }

  if (step.message.startsWith("UNSUPPORTED:")) return "Unsupported";

  if (isMutationUncertainMessage(step.message)) {
    return "Outcome unknown";
  }

  return step.message.startsWith(SKIPPED_PREFIX) ? "Skipped" : "Failed";
};

export const PresetsView = ({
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
        <PanelCardView title="Saved Presets">
          {loadError ? (
            <div role="alert">
              <p className={styles.error}>{loadError}</p>
              {items.length > 0 ? (
                <p className={styles.warning}>
                  This list may be out of date. Apply is disabled until it
                  reloads.
                </p>
              ) : null}
              <button type="button" className={controls.button} onClick={onReload}>
                Retry
              </button>
            </div>
          ) : null}
          {isStorageUncertain ? (
            <p className={styles.warning} role="alert">
              The last preset change is unconfirmed. Saving and deleting are
              blocked until the list reloads.
            </p>
          ) : null}
          {notice ? (
            <div role="alert">
              <p className={styles.warning}>{notice}</p>
              <button
                type="button"
                className={controls.button}
                onClick={onDismissNotice}
              >
                Dismiss
              </button>
            </div>
          ) : null}
          {isLoading ? <p className={controls.hint}>Loading presets…</p> : null}
          {!isLoading && !loadError && items.length === 0 ? (
            <p className={controls.hint}>No presets saved yet.</p>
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
                    <summary>Approve a session reminder</summary>
                    <p className={controls.hint}>
                      Replace the current reminder with this exact preset. Nothing is applied automatically.
                      Login requires launch at login in Settings. Resume requires the app to stay open.
                    </p>
                    <div className={controls.actionRow}>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled || !item.reminders.launch}
                        onClick={() => item.reminders?.approve(true, false)}>Login only</button>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled}
                        onClick={() => item.reminders?.approve(false, true)}>Resume only</button>
                      <button type="button" className={controls.button}
                        disabled={item.reminders.disabled || !item.reminders.launch}
                        onClick={() => item.reminders?.approve(true, true)}>Both</button>
                    </div>
                  </details>
                )}
                {item.isReviewRequired ? (
                  <div className={controls.actionRow}>
                    <span className={styles.warning}>
                      Changed since you last viewed it.
                    </span>
                    <button
                      type="button"
                      className={controls.button}
                      aria-label={`Confirm review of preset ${item.name}`}
                      disabled={item.isReviewDisabled}
                      onClick={item.onConfirmReview}
                    >
                      I have reviewed it
                    </button>
                  </div>
                ) : null}
                <div className={controls.actionRow}>
                  <button
                    type="button"
                    className={controls.buttonPrimary}
                    aria-label={`${item.applyLabel}: preset ${item.name}`}
                    disabled={item.isApplyDisabled}
                    onClick={item.onApply}
                  >
                    {item.isApplying ? "Applying…" : item.applyLabel}
                  </button>
                  <button
                    type="button"
                    className={controls.button}
                    aria-label={`Edit preset ${item.name}`}
                    onClick={item.onEdit}
                  >
                    Edit
                  </button>
                  {item.isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        className={controls.buttonDanger}
                        disabled={isDeleteDisabled}
                        onClick={item.onConfirmDelete}
                      >
                        {item.isDeleting ? "Deleting…" : "Confirm delete"}
                      </button>
                      <button
                        type="button"
                        className={controls.button}
                        onClick={item.onCancelDelete}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={controls.buttonDanger}
                      aria-label={`Delete preset ${item.name}`}
                      disabled={isDeleteDisabled}
                      onClick={item.onRequestDelete}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </PanelCardView>

        {applyReport ? (
          <PanelCardView title="Last Apply" label={applyReport.presetName}>
            {applyReport.error ? (
              <p className={styles.error}>{applyReport.error}</p>
            ) : null}
            {applyReport.result ? (
              <>
                <p className={controls.hint}>{applyReport.result.message}</p>
                <ul className={styles.steps}>
                  {applyReport.result.steps.map((step, index) => (
                    <li
                      key={`${step.feature}-${index}`}
                      className={step.success ? styles.success : styles.failure}
                    >
                      <strong>
                        {getStepOutcome(step)}: {step.feature}
                      </strong>
                      <span>{step.message}</span>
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
                Dismiss report
              </button>
            </div>
          </PanelCardView>
        ) : null}
      </div>

      <div className={styles.column}>{editor}</div>
    </div>
  );
};
