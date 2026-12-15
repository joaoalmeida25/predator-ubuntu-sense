import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { SnapshotGate } from "../../../../shared/components/snapshot-gate/snapshot-gate.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import {
  DEFAULT_DRAFT_BRIGHTNESS,
  DEFAULT_DRAFT_COLOR,
  toHexColor,
} from "../../../../shared/utils/color.utils";
import {
  formatPercent,
  formatText,
} from "../../../../shared/utils/format.utils";
import { useLightingControls } from "../../hooks/use-lighting-controls/use-lighting-controls.hook";
import { KeyboardEffects } from "../keyboard-effects/keyboard-effects.component";
import { LightingView } from "./lighting-view.component";

export const Lighting = (): ReactElement => {
  const { canWrite, pendingAction } = useControlCenter();
  const { drafts, updateDraft, applyLighting, probe } = useLightingControls();

  return (
    <PageLayoutView
      title="Lighting"
      description="Keyboard zones and effects, cover static color and explicit target probes. No visual readback."
    >
      <SnapshotGate>
        {({ lighting, capabilities }) => (
          <LightingView
            keyboardEffects={
              <KeyboardEffects
                capability={capabilities.lighting}
                zones={lighting.zones}
                effects={lighting.effects}
              />
            }
            capability={capabilities.lighting}
            rawState={lighting.rawState}
            devices={lighting.devices.map((device) => {
              const currentColor = toHexColor(device.color);
              const draftColor =
                drafts[device.id]?.color ?? currentColor ?? DEFAULT_DRAFT_COLOR;
              const draftBrightness =
                drafts[device.id]?.brightness ??
                device.brightness ??
                DEFAULT_DRAFT_BRIGHTNESS;

              const target = device.id === "button" || device.id === "lid" ? device.id : null;
              return {
                probeOnly: target === "button",
                probeCapability: target ? capabilities.lightingProbe : null,
                onProbe: () => { if (target) void probe(target); },
                id: device.id,
                label: device.label,
                isSupported:
                  device.available,
                unavailableReason:
                  device.reason ?? capabilities.lighting.reason,
                currentColor,
                currentColorLabel: formatText(device.color),
                currentBrightnessLabel: formatPercent(device.brightness),
                draftColor,
                draftBrightness,
                isDisabled: !canWrite,
                isPending: pendingAction === `lighting:${device.id}`,
                onColorChange: (color: string) =>
                  updateDraft(device.id, { color }),
                onBrightnessChange: (brightness: number) =>
                  updateDraft(device.id, { brightness }),
                onApply: () =>
                  void applyLighting(device.id, draftColor, draftBrightness),
              };
            })}
          />
        )}
      </SnapshotGate>
    </PageLayoutView>
  );
};
