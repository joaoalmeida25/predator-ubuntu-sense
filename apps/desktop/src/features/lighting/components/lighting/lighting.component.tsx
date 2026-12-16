import { getDeviceLabel } from "../../../../shared/i18n/label.utils";
import type { ReactElement } from "react";

import laptopRenderUrl from "../../../../assets/device/predator-laptop.webp";
import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import {
  DEFAULT_DRAFT_BRIGHTNESS,
  DEFAULT_DRAFT_COLOR,
  toHexColor,
} from "../../../../shared/utils/color.utils";
import { formatPercent } from "../../../../shared/utils/format.utils";
import { useLightingControls } from "../../hooks/use-lighting-controls/use-lighting-controls.hook";
import { KeyboardEffects } from "../keyboard-effects/keyboard-effects.component";
import { LightingView } from "./lighting-view.component";
import styles from "./lighting.module.css";

interface LightingProps {
  isActive: boolean;
}

export const Lighting = ({ isActive }: LightingProps): ReactElement => {
  const { i18n, canWrite, pendingAction } = useControlCenter();
  const { drafts, updateDraft, applyLighting, probe } = useLightingControls();

  return (
    <div className={isActive ? styles.activePage : styles.hiddenPage}>
      <PageLayoutView
        title={i18n.t("nav.lighting")}
        description={i18n.t("lighting.description")}
      >
        <SnapshotGate>
          {({ lighting, lightingHistory, capabilities }) => (
            <LightingView
              i18n={i18n}
              keyboardEffects={
                <KeyboardEffects
                  capability={capabilities.lighting}
                  zones={lighting.zones}
                  effects={lighting.effects}
                  history={lightingHistory}
                />
              }
              rawState={lighting.rawState}
              deviceImageUrl={laptopRenderUrl}
              devices={lighting.devices.filter((device) => device.id !== "button").map((device) => {
                const receipt = device.available
                  ? device.id === "keyboard"
                    ? lightingHistory?.keyboard
                    : device.id === "lid" ? lightingHistory?.lid : null
                  : null;
                const lastColor = toHexColor(receipt?.color ?? null);
                const draftColor =
                  drafts[device.id]?.color ?? lastColor ?? DEFAULT_DRAFT_COLOR;
                const draftBrightness =
                  drafts[device.id]?.brightness ??
                  receipt?.brightness ??
                  DEFAULT_DRAFT_BRIGHTNESS;

                const target = device.id === "button" || device.id === "lid" ? device.id : null;
                return {
                  probeOnly: target === "button" || (target === "lid" && !device.available && capabilities.lightingProbe.available),
                  probeCapability: target ? capabilities.lightingProbe : null,
                  isProbePending: pendingAction === `lighting:probe:${device.id}`,
                  onProbe: () => {
                    if (canWrite && target && capabilities.lightingProbe.available) void probe(target);
                  },
                  id: device.id,
                  label: getDeviceLabel(i18n, device.id, device.label),
                  isSupported:
                    device.available,
                  unavailableReason:
                    device.reason ?? capabilities.lighting.reason,
                  lastColor,
                  lastBrightnessLabel: formatPercent(i18n, receipt?.brightness ?? null),
                  draftColor,
                  draftBrightness,
                  isDisabled: !canWrite,
                  isPending: pendingAction === `lighting:${device.id}`,
                  onColorChange: (color: string) =>
                    updateDraft(device.id, { color, brightness: draftBrightness }),
                  onBrightnessChange: (brightness: number) =>
                    updateDraft(device.id, { color: draftColor, brightness }),
                  onApply: () => {
                    if (canWrite && device.available && device.id !== "button") {
                      void applyLighting(device.id, draftColor, draftBrightness);
                    }
                  },
                };
              })}
            />
          )}
        </SnapshotGate>
      </PageLayoutView>
    </div>
  );
};
