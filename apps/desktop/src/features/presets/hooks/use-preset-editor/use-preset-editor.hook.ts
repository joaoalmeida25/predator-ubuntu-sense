import { getFanCurve } from "../../../../shared/services/fan/get-fan-curve/get-fan-curve.service";
import { useCallback, useEffect, useState } from "react";

import type {
  Preset,
  PresetInput,
  PresetLighting,
} from "../../../../shared/types/preset.type";
import {
  adoptSavedPreset,
  openDraft,
  reviseDraft,
  type PresetDraftTicket,
} from "../../utils/preset-editor.utils";
import type { UsePresetEditorResult } from "./use-preset-editor.types";

export const usePresetEditor = (): UsePresetEditorResult => {
  const [curve, setCurve] = useState<PresetInput["fanCurve"]>(null);
  useEffect(() => {
    let active = true;
    void getFanCurve().then((data) => { if (active) setCurve(data); }, () => {
      if (active) setCurve(null);
    });
    return () => { active = false; };
  }, []);
  const [state, setState] = useState(() => openDraft());

  const startNew = useCallback((): void => setState(openDraft()), []);

  const edit = useCallback(
    (preset: Preset): void => setState(openDraft(preset)),
    [],
  );

  const adoptSaved = useCallback(
    (ticket: PresetDraftTicket, preset: Preset): void => {
      setState((current) => adoptSavedPreset(current, ticket, preset));
    },
    [],
  );

  // A deletion that completes after typing must not erase the newer draft.
  const discard = useCallback((presetId: string, ticket: PresetDraftTicket): void => {
    setState((current) => {
      if (current.draft.id !== presetId || current.draftKey !== ticket.draftKey) return current;
      if (current.revision === ticket.revision) return openDraft();
      return { ...openDraft(), draft: { ...current.draft, id: null } };
    });
  }, []);

  const change = useCallback((partial: Partial<PresetInput>): void => {
    setState((current) =>
      reviseDraft(current, { ...current.draft, ...partial }),
    );
  }, []);

  const setLighting = useCallback((entry: PresetLighting): void => {
    setState((current) => {
      const { lighting } = current.draft;
      const exists = lighting.some((item) => item.device === entry.device);

      return reviseDraft(current, {
        ...current.draft,
        lighting: exists
          ? lighting.map((item) =>
              item.device === entry.device ? entry : item,
            )
          : [...lighting, entry],
      });
    });
  }, []);

  const removeLighting = useCallback((deviceId: string): void => {
    setState((current) =>
      reviseDraft(current, {
        ...current.draft,
        lighting: current.draft.lighting.filter(
          (entry) => entry.device !== deviceId,
        ),
      }),
    );
  }, []);

  return {
    ...state,
    curve,
    startNew,
    edit,
    adoptSaved,
    discard,
    change,
    setLighting,
    removeLighting,
  };
};
