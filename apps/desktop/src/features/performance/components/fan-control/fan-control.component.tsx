import type { ReactElement } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type {
  Capability,
  FanPair,
} from "../../../../shared/types/control-snapshot.type";
import type { Translator } from "../../../../shared/i18n/translator.utils";
import { useFanControls } from "../../hooks/use-fan-controls/use-fan-controls.hook";
import { FanControlView } from "./fan-control-view.component";

// Mirrors the backend floor, which is what enforces it.
const MANUAL_MIN_PERCENT = 50;

interface FanControlProps {
  capability: Capability;
  reported: FanPair | null;
}

const describeSetting = (i18n: Translator, pair: FanPair | null): string => {
  if (pair === null) {
    return i18n.t("common.notAvailable");
  }

  if (pair.cpu === 0 && pair.gpu === 0) {
    return i18n.t("common.automatic");
  }

  return i18n.t("performance.fanPair", { cpu: pair.cpu, gpu: pair.gpu });
};

export const FanControl = ({
  capability,
  reported,
}: FanControlProps): ReactElement => {
  const { canWrite, pendingAction, i18n } = useControlCenter();
  const { draft, updateDraft, applyFanSpeeds } = useFanControls();

  return (
    <FanControlView
      i18n={i18n}
      settingLabel={describeSetting(i18n, reported)}
      capability={capability}
      minPercent={MANUAL_MIN_PERCENT}
      cpu={draft.cpu}
      gpu={draft.gpu}
      isDisabled={!canWrite}
      isPending={pendingAction === "fan:manual"}
      onCpuChange={(cpu) => updateDraft({ cpu })}
      onGpuChange={(gpu) => updateDraft({ gpu })}
      onApply={() => void applyFanSpeeds()}
    />
  );
};
