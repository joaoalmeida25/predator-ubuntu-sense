import type { ReactElement } from "react";

import { PageLayoutView } from "../../../../shared/components/page-layout/page-layout-view.component";
import { useControlCenter } from "../../../../shared/context/control-center/control-center.context";
import { NOT_AVAILABLE } from "../../../../shared/utils/format.utils";
import {
  MAX_POLL_INTERVAL_SECONDS,
  MIN_POLL_INTERVAL_SECONDS,
} from "../../../../shared/utils/poll-interval.utils";
import { useDiagnostics } from "../../hooks/use-diagnostics/use-diagnostics.hook";
import { usePreferencesForm } from "../../hooks/use-preferences-form/use-preferences-form.hook";
import { buildDiagnosticsReport } from "../../utils/diagnostics-report.utils";
import { SettingsView } from "./settings-view.component";

const capabilityLabels = {
  performanceProfile: "Performance profile",
  fanMode: "Fan mode",
  fanManual: "Manual fan speeds",
  fanCurve: "Fan curve runtime",
  fanCurvePreview: "Single-sample curve preview",
  lighting: "Keyboard lighting",
  lidLighting: "Cover static color",
  lightingProbe: "Target probes",
  batteryCalibration: "Battery calibration",
  gpuMux: "GPU MUX",
  modeKey: "Mode key observation",
  predatorSenseKey: "PredatorSense key",
  batteryLimiter: "Battery limiter",
  bootSound: "Boot sound",
  backlightTimeout: "Backlight timeout",
  lcdOverride: "LCD override",
  usbCharging: "USB charging",
} as const;

const runtimeLabels = {
  holdStatus: "Hardware write hold",
  platformProfileUsable: "Validated platform profile provider",
  hotkeyDeviceAvailable: "Acer EC HID identity and node",
  wmiHotkeysAvailable: "WMI hotkey metadata",
  linuwuLoaded: "Linuwu module loaded",
  platformProfileAvailable: "Platform profile interface",
  nitroSenseAvailable: "NitroSense interface",
  predatorSenseAvailable: "PredatorSense interface",
  eneRgbAvailable: "ENE HID identity and node",
  acerRgbAvailable: "Acer RGB tooling",
  acerRgbDeviceAvailable: "Acer RGB device",
  acerRgbdActive: "acer-rgbd service active",
  damxDaemonActive: "DAMX daemon active",
} as const;

export const Settings = (): ReactElement => {
  const {
    session,
    snapshotState,
    preferencesState,
    pendingAction,
    hardwareHold,
    isRefreshing,
    refreshManually,
    reloadPreferences,
  } = useControlCenter();
  const { intervalValue, validationMessage, setIntervalValue, submit } =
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
  const report = buildDiagnosticsReport(
    snapshotState,
    appVersion,
    hardwareHold,
  );

  const capabilityItems = snapshot
    ? Object.entries(capabilityLabels).map(([id, label]) => {
        const capability =
          snapshot.capabilities[id as keyof typeof capabilityLabels];

        return {
          id,
          label,
          value: capability.available
            ? "Available"
            : capability.reason ?? "Unavailable",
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
          label,
          value: typeof value === "string" ? value : value == null ? "Unknown" : value ? "Yes" : "No",
        };
      })
    : [];

  return (
    <PageLayoutView
      title="Settings"
      description="Preferences, system capabilities and diagnostics."
    >
      <SettingsView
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
        appVersion={appVersion ?? NOT_AVAILABLE}
        runtimeItems={[{ id: "panel", label: "Internal panel GPU", value: snapshot?.display.internalPanelGpu ?? NOT_AVAILABLE }, ...runtimeItems]}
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
