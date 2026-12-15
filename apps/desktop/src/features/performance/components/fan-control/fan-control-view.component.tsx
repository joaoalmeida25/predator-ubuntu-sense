import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import type { FanControlViewProps } from "./fan-control-view.types";

export const FanControlView = ({
  i18n,
  settingLabel,
  capability,
  minPercent,
  cpu,
  gpu,
  isDisabled,
  isPending,
  onCpuChange,
  onGpuChange,
  onApply,
}: FanControlViewProps): ReactElement => {
  return (
    <>
      <p className={controls.hint}>{i18n.t("performance.fanSetting")}: {settingLabel}</p>
      {capability.available ? (
        <>
          <label className={controls.field}>
            {i18n.t("performance.cpuFan")}: {i18n.number(cpu / 100, { style: "percent" })}
            <input
              type="range"
              min={minPercent}
              max={100}
              value={cpu}
              disabled={isDisabled}
              onChange={(event) => onCpuChange(Number(event.target.value))}
            />
          </label>
          <label className={controls.field}>
            {i18n.t("performance.gpuFan")}: {i18n.number(gpu / 100, { style: "percent" })}
            <input
              type="range"
              min={minPercent}
              max={100}
              value={gpu}
              disabled={isDisabled}
              onChange={(event) => onGpuChange(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className={controls.button}
            disabled={isDisabled}
            onClick={onApply}
          >
            {isPending ? i18n.t("common.applying") : i18n.t("performance.setManual")}
          </button>
          <p className={controls.hint}>
            {i18n.t("performance.manualWarning")}
          </p>
        </>
      ) : (
        <CapabilityNoticeView i18n={i18n} reason={capability.reason} />
      )}
    </>
  );
};
