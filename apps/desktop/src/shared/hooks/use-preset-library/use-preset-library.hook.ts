import { useState, useSyncExternalStore } from "react";

import { applyPreset } from "../../services/presets/apply-preset/apply-preset.service";
import { deletePreset } from "../../services/presets/delete-preset/delete-preset.service";
import { listPresets } from "../../services/presets/list-presets/list-presets.service";
import { savePreset } from "../../services/presets/save-preset/save-preset.service";
import type { RunControlAction } from "../use-control-action/use-control-action.types";
import { createPresetLibrary } from "./preset-library.utils";
import type { UsePresetLibraryResult } from "./use-preset-library.types";

export const usePresetLibrary = (
  runAction: RunControlAction,
): UsePresetLibraryResult => {
  const [library] = useState(() =>
    createPresetLibrary(
      {
        list: listPresets,
        save: savePreset,
        remove: deletePreset,
        apply: applyPreset,
      },
      runAction,
    ),
  );
  const state = useSyncExternalStore(library.subscribe, library.getState);

  return {
    ...state,
    reload: library.reload,
    save: library.save,
    remove: library.remove,
    apply: library.apply,
    confirmReview: library.confirmReview,
    dismissReport: library.dismissReport,
    dismissNotice: library.dismissNotice,
  };
};
