import type { ReactElement } from "react";

import { CapabilityNoticeView } from "../../../../shared/components/capability-notice/capability-notice-view.component";
import controls from "../../../../shared/styles/controls.module.css";
import type { FanControlViewProps } from "./fan-control-view.types";

export const FanControlView = ({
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
      <p className={controls.hint}>Driver-reported setting: {settingLabel}</p>
      {capability.available ? (
        <>
          <label className={controls.field}>
            CPU fan: {cpu}%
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
            GPU fan: {gpu}%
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
            {isPending ? "Applying…" : "Set manual speeds"}
          </button>
          <p className={controls.hint}>
            Manual speeds may persist. Prepare independent recovery first. Request auto when finished. A hold blocks auto too. See Settings for recovery.
          </p>
        </>
      ) : (
        <CapabilityNoticeView reason={capability.reason} />
      )}
    </>
  );
};
