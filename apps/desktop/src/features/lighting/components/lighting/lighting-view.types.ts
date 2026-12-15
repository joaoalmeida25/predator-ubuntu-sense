import type { Translator } from "../../../../shared/i18n/translator.utils";
import type { ReactNode } from "react";

import type { LightingDeviceCardViewProps } from "../lighting-device-card/lighting-device-card-view.types";

export interface LightingViewProps {
  i18n: Translator;
  devices: Omit<LightingDeviceCardViewProps, "i18n">[];
  rawState: string | null;
  keyboardEffects: ReactNode;
}
