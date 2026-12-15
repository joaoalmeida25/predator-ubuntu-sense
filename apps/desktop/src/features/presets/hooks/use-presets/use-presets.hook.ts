import { useEffect } from "react";

import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { UsePresetsResult } from "./use-presets.types";

// Preset state lives in the provider, so reports and uncertainty survive
// navigation. The list is read again each time the page opens.
export const usePresets = (): UsePresetsResult => {
  const { presets } = useControlCenter();
  const { reload } = presets;

  useEffect(() => {
    void reload();
  }, [reload]);

  return presets;
};
