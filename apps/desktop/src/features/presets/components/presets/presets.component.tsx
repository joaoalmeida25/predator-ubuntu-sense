import { useState, type ReactElement } from "react";

import { confirmProfile } from "../../../../shared/utils/write-preflight.utils";
import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import type { Preset, PresetInput } from "../../../../shared/types/preset.type";
import { usePresetEditor } from "../../hooks/use-preset-editor/use-preset-editor.hook";
import { usePresets } from "../../hooks/use-presets/use-presets.hook";
import {
  describePreset,
  getPresetSupport,
} from "../../utils/preset-draft.utils";
import { PresetEditor } from "../preset-editor/preset-editor.component";
import { PresetsView } from "./presets-view.component";
import type { PresetListItem } from "./presets-view.types";

export const Presets = (): ReactElement => {
  const { session, snapshotState, canWrite, pendingAction } = useControlCenter();
  const {
    presetsState,
    applyReport,
    notice,
    reviewRequiredIds,
    isStorageUncertain,
    reconciledDraft,
    reload,
    save,
    remove,
    apply,
    confirmReview,
    dismissReport,
    dismissNotice,
  } = usePresets();
  const editor = usePresetEditor();
  const [confirmingDelete, setConfirmingDelete] = useState<Preset | null>(null);
  const snapshot = snapshotState.data;
  const isBusy = pendingAction !== null;
  const isListCurrent = presetsState.status === "success";
  // After an unconfirmed creation, saving again updates the stored record.
  const draft =
    editor.draft.id === null && reconciledDraft?.draftKey === editor.draftKey
      ? { ...editor.draft, id: reconciledDraft.presetId }
      : editor.draft;

  const handleSave = async (submitted: PresetInput): Promise<void> => {
    const ticket = { draftKey: editor.draftKey, revision: editor.revision };
    const preset = await save(submitted, ticket.draftKey, editor.original);

    if (preset) {
      editor.adoptSaved(ticket, preset);
    }
  };

  const handleDelete = async (preset: Preset): Promise<void> => {
    const ticket = { draftKey: editor.draftKey, revision: editor.revision };
    if (await remove(preset)) {
      editor.discard(preset.id, ticket);
    }

    setConfirmingDelete(null);
  };

  const items = (presetsState.data ?? []).map((preset): PresetListItem => {
    const support = snapshot ? getPresetSupport(preset, snapshot) : null;
    const isExecutable = support !== null && support.executableCount > 0;
    const isReviewRequired = reviewRequiredIds.includes(preset.id);
    let warning: string | null = null;

    if (support && support.unavailable.length > 0) {
      const scope = isExecutable
        ? "Partially supported"
        : "Nothing can be applied";

      warning = `${scope}. Not currently available: ${support.unavailable.join(", ")}.`;
    }

    const eligible = session.state.data?.reviewEnabled && !preset.fanMode &&
      !preset.fanManual && !preset.fanCurve && !preset.keyboardEffect &&
      !preset.lighting.length && !preset.zones.length &&
      preset.lcdOverride === null && preset.usbCharging === null;
    return {
      reminders: eligible ? {
        launch: session.state.data?.launch === true,
        disabled: !canWrite || !isListCurrent || isReviewRequired || isStorageUncertain ||
          !isExecutable || !!support?.unavailable.length,
        approve: (login, resume) => session.approve({ approved: preset, login, resume }),
      } : null,
      id: preset.id,
      name: preset.name,
      summary: describePreset(preset),
      warning,
      applyLabel:
        isExecutable && support.unavailable.length > 0
          ? "Apply supported settings"
          : "Apply",
      isApplyDisabled:
        !canWrite || !isListCurrent || !isExecutable || isReviewRequired,
      isReviewRequired,
      isReviewDisabled: !isListCurrent,
      isApplying: pendingAction === `preset:apply:${preset.id}`,
      isDeleting: pendingAction === `preset:delete:${preset.id}`,
      isConfirmingDelete: confirmingDelete === preset,
      onApply: () => {
        if (!canWrite || !support) return;
        const reviewed = support.reviewedFeatures;
        if (preset.profile && reviewed.includes("profile")) {
          const confirmation = confirmProfile(preset.profile, (message) => window.confirm(message));
          if (confirmation) void apply(preset, reviewed, confirmation);
          return;
        }
        void apply(preset, reviewed, null);
      },
      onConfirmReview: () => confirmReview(preset.id),
      onEdit: () => editor.edit(preset),
      onRequestDelete: () => setConfirmingDelete(preset),
      onCancelDelete: () => setConfirmingDelete(null),
      onConfirmDelete: () => void handleDelete(preset),
    };
  });

  return (
    <PageLayoutView
      title="Presets"
      description="Save groups of settings and apply them on demand."
    >
      <PresetsView
        items={items}
        isLoading={
          presetsState.status === "loading" && presetsState.data === null
        }
        loadError={presetsState.error}
        notice={notice}
        applyReport={applyReport}
        isDeleteDisabled={isBusy || isStorageUncertain || !isListCurrent}
        isStorageUncertain={isStorageUncertain}
        onReload={() => void reload()}
        onDismissNotice={dismissNotice}
        onDismissReport={dismissReport}
        editor={
          <PresetEditor
            editor={{ ...editor, draft }}
            snapshot={snapshot}
            isSaving={pendingAction === "preset:save"}
            isBusy={isBusy}
            isSaveBlocked={isStorageUncertain}
            onSave={(submitted) => void handleSave(submitted)}
          />
        }
      />
    </PageLayoutView>
  );
};
