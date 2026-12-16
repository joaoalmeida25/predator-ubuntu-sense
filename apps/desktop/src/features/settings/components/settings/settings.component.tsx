import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { describeReason } from "../../../../shared/i18n/technical-message.utils";
import {
  MAX_POLL_INTERVAL_SECONDS,
  MIN_POLL_INTERVAL_SECONDS,
} from "../../../../shared/utils/poll-interval.utils";
import { useDiagnostics } from "../../hooks/use-diagnostics/use-diagnostics.hook";
import { usePreferencesForm } from "../../hooks/use-preferences-form/use-preferences-form.hook";
import { buildDiagnosticsReport } from "../../utils/diagnostics-report.utils";
import { SettingsView } from "./settings-view.component";

const capabilityLabels = {
  performanceProfile: "capability.performanceProfile",
  fanMode: "capability.fanMode",
  fanManual: "capability.fanManual",
  fanCurve: "capability.fanCurve",
  fanCurvePreview: "capability.fanCurvePreview",
  lighting: "capability.lighting",
  lidLighting: "capability.lidLighting",
  lightingProbe: "capability.lightingProbe",
  batteryCalibration: "capability.batteryCalibration",
  gpuMux: "capability.gpuMux",
  modeKey: "capability.modeKey",
  predatorSenseKey: "capability.predatorSenseKey",
  batteryLimiter: "capability.batteryLimiter",
  bootSound: "capability.bootSound",
  backlightTimeout: "capability.backlightTimeout",
  lcdOverride: "capability.lcdOverride",
  usbCharging: "capability.usbCharging",
} as const;

const runtimeLabels = {
  holdStatus: "runtime.holdStatus",
  platformProfileUsable: "runtime.platformProfileUsable",
  hotkeyDeviceAvailable: "runtime.hotkeyDeviceAvailable",
  wmiHotkeysAvailable: "runtime.wmiHotkeysAvailable",
  linuwuLoaded: "runtime.linuwuLoaded",
  platformProfileAvailable: "runtime.platformProfileAvailable",
  nitroSenseAvailable: "runtime.nitroSenseAvailable",
  predatorSenseAvailable: "runtime.predatorSenseAvailable",
  eneRgbAvailable: "runtime.eneRgbAvailable",
  acerRgbAvailable: "runtime.acerRgbAvailable",
  acerRgbDeviceAvailable: "runtime.acerRgbDeviceAvailable",
  acerRgbdActive: "runtime.acerRgbdActive",
  damxDaemonActive: "runtime.damxDaemonActive",
} as const;

export const Settings = (): ReactElement => {
  const {
    i18n,
    session, desktopPower,
    feedback,
    snapshotState,
    preferencesState,
    pendingAction,
    hardwareHold,
    isRefreshing,
    refreshManually,
    reloadPreferences,
  } = useControlCenter();
  const { intervalValue, language, setLanguage, validationMessage, setIntervalValue, submit } =
    usePreferencesForm();
  const {
    recovery, observe,
    rawStatusState,
    appVersion,
    copyStatus,
    copyReport,
    reloadRawStatus,
  } = useDiagnostics();
  const snapshot = snapshotState.data;
  const panelGpu = snapshot?.display.internalPanelGpu;
  const report = buildDiagnosticsReport(
    snapshotState,
    appVersion,
    hardwareHold,
    feedback?.message,
  );

  const capabilityItems = snapshot
    ? Object.entries(capabilityLabels).map(([id, label]) => {
        const capability =
          snapshot.capabilities[id as keyof typeof capabilityLabels];

        return {
          id,
          label: i18n.t(label),
          available: capability.available,
          value: capability.available
            ? i18n.t("common.available")
            : describeReason(i18n, capability.reason).text,
        };
      })
    : [];

  const runtimeItems = snapshot
    ? Object.entries(runtimeLabels).map(([id, label]) => {
        const value = snapshotState.status === "success"
          ? snapshot.runtime[id as keyof typeof runtimeLabels]
          : null;
        return {
          id,
          label: i18n.t(label),
          value: value === "clear" || value === "held" ? i18n.t(`runtime.hold.${value}`)
            : i18n.t(value == null ? "common.unknown" : value ? "common.yes" : "common.no"),
        };
      })
    : [];

  return (
    <PageLayoutView
      title={i18n.t("nav.settings")}
      description={i18n.t("settings.description")}
    >
      <SettingsView
        i18n={i18n}
        language={language}
        onLanguageChange={setLanguage}
        capabilitySummary={snapshot ? i18n.t("settings.capabilitySummary", {
          available: Object.values(snapshot.capabilities).filter(({ available }) => available).length,
          total: Object.keys(snapshot.capabilities).length,
        }) : i18n.t("common.notAvailable")}
        desktopActive={desktopPower.active}
        desktopWorking={desktopPower.connecting || desktopPower.busy}
        desktopBusy={desktopPower.busy || desktopPower.connecting || pendingAction !== null || hardwareHold !== null}
        desktopError={desktopPower.error}
        onAuthorize={() => void desktopPower.connect()}
        sessionStatus={session.state.data}
        sessionError={session.state.error ?? session.state.data?.error ?? null}
        sessionBusy={pendingAction !== null}
        onLaunchChange={session.launch}
        onClearReview={() => session.approve({ login: false, resume: false, approved: null })}
        onReloadSession={() => void session.reload()}
        canObserve={snapshotState.status === "success" && snapshotState.data.capabilities.modeKey.available && pendingAction === null}
        observing={pendingAction === "observeModeKey"}
        onObserve={() => void observe()}
        recoveryLines={recovery.data ? [...recovery.data.warnings, ...recovery.data.steps]
          : recovery.error ? [recovery.error] : []}
        held={hardwareHold !== null || recovery.data?.hold === true}
        intervalValue={intervalValue}
        minInterval={MIN_POLL_INTERVAL_SECONDS}
        maxInterval={MAX_POLL_INTERVAL_SECONDS}
        validationMessage={validationMessage}
        preferencesError={preferencesState.error}
        isSaveDisabled={
          preferencesState.status !== "success" ||
          validationMessage !== null ||
          pendingAction !== null
        }
        isSaving={pendingAction === "preferences"}
        appVersion={appVersion ?? i18n.t("common.notAvailable")}
        runtimeItems={[{ id: "panel", label: i18n.t("runtime.internalPanelGpu"), value: panelGpu === "integrated" || panelGpu === "discrete" ? i18n.t(`runtime.${panelGpu}`) : panelGpu ?? i18n.t("common.notAvailable") }, ...runtimeItems]}
        capabilityItems={capabilityItems}
        diagnostics={snapshot?.diagnostics ?? []}
        rawStatus={rawStatusState.data}
        rawStatusError={rawStatusState.error}
        report={report}
        copyStatus={copyStatus}
        isRefreshing={isRefreshing}
        onIntervalChange={setIntervalValue}
        onSave={() => void submit()}
        onReloadPreferences={() => void reloadPreferences()}
        onRefresh={() => {
          void refreshManually();
          void reloadRawStatus();
        }}
        onCopyReport={() => void copyReport(report)}
      />
    </PageLayoutView>
  );
};
