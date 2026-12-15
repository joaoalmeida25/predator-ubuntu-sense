import type { Preset, PresetInput } from "../../types/preset.type";
import {
  findUncertainMutation,
  isPresetStaleMessage,
  isStorageUncertainMessage,
} from "../../utils/backend-error.utils.ts";
import {
  createCoalescedReader,
  type ReadOutcome,
} from "../../utils/coalesced-reader.utils.ts";
import { getErrorMessage } from "../../utils/error-message.utils.ts";
import type { RunControlAction } from "../use-control-action/use-control-action.types";
import type {
  PresetLibraryActions,
  PresetLibraryServices,
  PresetLibraryState,
} from "./use-preset-library.types";

export interface PresetLibraryStore extends PresetLibraryActions {
  getState: () => PresetLibraryState;
  subscribe: (listener: () => void) => () => void;
}

interface UnconfirmedCreate {
  draftKey: number;
  input: PresetInput;
  // Null when the list was not current before saving.
  previousIds: string[] | null;
}

const LIST_NOT_RELOADED =
  "The preset list could not be reloaded, so applying is disabled until it is.";

const sameCurve = (a: Preset["fanCurve"], b: Preset["fanCurve"]): boolean => {
  if (!a || !b) return a === b;
  return a.policy.hysteresisC === b.policy.hysteresisC &&
    a.policy.minDwellSeconds === b.policy.minDwellSeconds &&
    a.policy.staleAfterSeconds === b.policy.staleAfterSeconds &&
    a.policy.maxTemperatureC === b.policy.maxTemperatureC &&
    (["cpu", "gpu"] as const).every((side) =>
      a[side].length === b[side].length && a[side].every((point, index) =>
        point.temperatureC === b[side][index].temperatureC &&
        point.percent === b[side][index].percent));
};

const hasSameSettings = (preset: Preset, input: PresetInput): boolean => {
  return (
    preset.name === input.name &&
    preset.profile === input.profile &&
    preset.lcdOverride === input.lcdOverride &&
    preset.usbCharging === input.usbCharging &&
    preset.fanManual?.cpu === input.fanManual?.cpu &&
    preset.fanManual?.gpu === input.fanManual?.gpu &&
    preset.keyboardEffect?.effect === input.keyboardEffect?.effect &&
    preset.keyboardEffect?.color === input.keyboardEffect?.color &&
    preset.keyboardEffect?.brightness === input.keyboardEffect?.brightness &&
    preset.keyboardEffect?.speed === input.keyboardEffect?.speed &&
    preset.keyboardEffect?.direction === input.keyboardEffect?.direction &&
    preset.zones.length === input.zones.length &&
    preset.zones.every((zone, index) => {
      const other = input.zones[index];
      return zone.zone === other.zone && zone.color === other.color && zone.brightness === other.brightness;
    }) &&
    sameCurve(preset.fanCurve, input.fanCurve) &&
    preset.fanMode === input.fanMode &&
    preset.batteryLimiter === input.batteryLimiter &&
    preset.bootSound === input.bootSound &&
    preset.backlightTimeout === input.backlightTimeout &&
    preset.lighting.length === input.lighting.length &&
    preset.lighting.every((light, index) => {
      const other = input.lighting[index];

      return (
        light.device === other.device &&
        light.color === other.color &&
        light.brightness === other.brightness
      );
    })
  );
};

export const createPresetLibrary = (
  services: PresetLibraryServices,
  runAction: RunControlAction,
): PresetLibraryStore => {
  const listeners = new Set<() => void>();
  let reconciledOriginal: Preset | null = null;
  let unconfirmedCreate: UnconfirmedCreate | null = null;
  let state: PresetLibraryState = {
    presetsState: { status: "idle", data: null, error: null },
    applyReport: null,
    notice: null,
    reviewRequiredIds: [],
    isStorageUncertain: false,
    reconciledDraft: null,
  };

  const update = (change: Partial<PresetLibraryState>): void => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  const findCreated = (presets: Preset[]): Preset | undefined => {
    if (!unconfirmedCreate) {
      return undefined;
    }

    const { input, previousIds } = unconfirmedCreate;

    return presets.find(
      (preset) =>
        !previousIds?.includes(preset.id) && hasSameSettings(preset, input),
    );
  };

  const publishList = (outcome: ReadOutcome<Preset[]>): void => {
    if (!outcome.isSuccess) {
      update({
        presetsState: {
          status: "error",
          data: state.presetsState.data,
          error: getErrorMessage(outcome.error),
        },
      });

      return;
    }

    const created = findCreated(outcome.data);
    // A link to a record that is no longer listed is dropped.
    const previousLink = outcome.data.some(
      (preset) => preset.id === state.reconciledDraft?.presetId,
    )
      ? state.reconciledDraft
      : null;
    const reconciledDraft =
      created && unconfirmedCreate
        ? { draftKey: unconfirmedCreate.draftKey, presetId: created.id }
        : previousLink;

    if (created) reconciledOriginal = created;
    if (!reconciledDraft) reconciledOriginal = null;
    unconfirmedCreate = null;
    update({
      presetsState: { status: "success", data: outcome.data, error: null },
      isStorageUncertain: false,
      reconciledDraft,
    });
  };

  const reader = createCoalescedReader(services.list, publishList);

  // Rows stay visible while loading, but cannot be applied.
  const reload = (): Promise<void> => {
    update({
      presetsState: {
        status: "loading",
        data: state.presetsState.data,
        error: null,
      },
    });

    return reader.readFresh();
  };

  const isListCurrent = (): boolean => state.presetsState.status === "success";

  const getStorageFailure = (message: string): string => {
    return isListCurrent()
      ? `${message} The preset list was reloaded. Check it before trying again.`
      : `${message} ${LIST_NOT_RELOADED} Saving and deleting are also blocked.`;
  };

  const save = async (
    input: PresetInput,
    draftKey: number,
    original: Preset | null,
  ): Promise<Preset | null> => {
    if (state.isStorageUncertain) {
      return null;
    }

    const trimmed = { ...input, name: input.name.trim() };
    const previousIds = isListCurrent()
      ? (state.presetsState.data ?? []).map((preset) => preset.id)
      : null;

    const saved = await runAction({
      key: "preset:save",
      isHardwareWrite: false,
      refreshAfter: false,
      action: async () => {
        let preset: Preset;

        try {
          const expected = original ?? (state.reconciledDraft?.draftKey === draftKey
            ? reconciledOriginal : null);
          preset = await services.save(trimmed, expected);
        } catch (error: unknown) {
          const message = getErrorMessage(error);

          if (!isStorageUncertainMessage(message)) {
            await reload();
            throw error;
          }

          unconfirmedCreate =
            trimmed.id === null
              ? { draftKey, input: trimmed, previousIds }
              : null;
          update({ isStorageUncertain: true, reconciledDraft: null });
          await reload();

          const found =
            state.reconciledDraft?.draftKey === draftKey
              ? " A matching preset is stored, and the editor now points to it."
              : "";

          throw new Error(`${getStorageFailure(message)}${found}`);
        }

        await reload();

        return preset;
      },
      describe: (preset) =>
        isListCurrent()
          ? { tone: "success", message: `Preset "${preset.name}" saved.` }
          : {
              tone: "error",
              message: `Preset "${preset.name}" was saved. ${LIST_NOT_RELOADED}`,
            },
    });

    return saved;
  };

  const remove = async (original: Preset): Promise<boolean> => {
    if (state.isStorageUncertain) {
      return false;
    }

    // An older confirmation must never authorize a replacement with the same ID.
    if (!isListCurrent() || !state.presetsState.data?.includes(original)) return false;
    const presetId = original.id;
    const result = await runAction({
      key: `preset:delete:${presetId}`,
      isHardwareWrite: false,
      refreshAfter: false,
      action: async () => {
        let deletion: { message: string };

        try {
          deletion = await services.remove(presetId, original);
        } catch (error: unknown) {
          const message = getErrorMessage(error);
          const isUncertain = isStorageUncertainMessage(message);

          if (isUncertain) {
            update({ isStorageUncertain: true });
          }

          await reload();
          throw isUncertain ? new Error(getStorageFailure(message)) : error;
        }

        update({
          reviewRequiredIds: state.reviewRequiredIds.filter(
            (id) => id !== presetId,
          ),
          reconciledDraft:
            state.reconciledDraft?.presetId === presetId
              ? null
              : state.reconciledDraft,
        });
        await reload();

        return deletion;
      },
      describe: (deletion) =>
        isListCurrent()
          ? { tone: "success", message: deletion.message }
          : {
              tone: "error",
              message: `${deletion.message} ${LIST_NOT_RELOADED}`,
            },
    });

    return result !== null;
  };

  // Sends the listed row itself, so the backend can reject any other version.
  const apply = async (preset: Preset, reviewedFeatures: string[], confirmedProfile: string | null): Promise<void> => {
    if (
      !isListCurrent() ||
      !state.presetsState.data?.includes(preset) ||
      (reviewedFeatures?.includes("profile") && (!confirmedProfile || confirmedProfile !== preset.profile)) ||
      state.reviewRequiredIds.includes(preset.id)
    ) {
      return;
    }

    await runAction({
      key: `preset:apply:${preset.id}`,
      isHardwareWrite: true,
      action: async () => {
        update({ notice: null });

        try {
          const result = await services.apply(preset, reviewedFeatures, confirmedProfile);
          update({
            applyReport: { presetName: preset.name, result, error: null },
          });

          return result;
        } catch (error: unknown) {
          const message = getErrorMessage(error);

          if (!isPresetStaleMessage(message)) {
            update({
              applyReport: {
                presetName: preset.name,
                result: null,
                error: message,
              },
            });
            throw error;
          }

          update({
            notice: `"${preset.name}" changed or was deleted after it was listed. Nothing was applied. Review the reloaded list before applying.`,
            reviewRequiredIds: [...state.reviewRequiredIds, preset.id],
          });
          await reload();
          throw error;
        }
      },
      findUncertainty: findUncertainMutation,
      // A partial application is reported as a failure, never as success.
      describe: (result) => ({
        tone:
          result.steps.length > 0 && result.steps.every((step) => step.success)
            ? "success"
            : "error",
        message: result.message,
      }),
    });
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    reload,
    save,
    remove,
    apply,
    confirmReview: (presetId) => {
      if (isListCurrent()) {
        update({
          reviewRequiredIds: state.reviewRequiredIds.filter(
            (id) => id !== presetId,
          ),
        });
      }
    },
    dismissReport: () => update({ applyReport: null }),
    dismissNotice: () => update({ notice: null }),
  };
};
