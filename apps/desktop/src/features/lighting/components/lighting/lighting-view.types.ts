import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactNode } from "react";

import type { LightingDeviceCardProps } from "../lighting-device-card/lighting-device-card-view.types";

export interface LightingViewProps {
  i18n: Translator;
  devices: Omit<LightingDeviceCardProps, "i18n">[];
  deviceImageUrl: string;
  rawState: string | null;
  keyboardEffects: ReactNode;
}
