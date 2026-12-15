import type { ReactNode } from "react";

import type { Capability } from "../../../../shared/types/control-snapshot.type";
import type { LightingDeviceCardViewProps } from "../lighting-device-card/lighting-device-card-view.types";

export interface LightingViewProps {
  capability: Capability;
  devices: (LightingDeviceCardViewProps & { id: string })[];
  rawState: string | null;
  keyboardEffects: ReactNode;
}
