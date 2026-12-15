import type { AsyncState } from "../../../shared/types/async-state.type";
import type {
  Capability,
  ControlSnapshot,
} from "../../../shared/types/control-snapshot.type";
import { englishTranslator } from "../../../shared/i18n/translator.utils";
import { formatText } from "../../../shared/utils/format.utils";

const NOT_AVAILABLE = englishTranslator.t("common.notAvailable");

const describeCapability = (capability: Capability): string => {
  if (capability.available) {
    return "available";
  }

  return `unavailable (${capability.reason ?? "no reason reported"})`;
};

const toSection = (title: string, lines: string[]): string[] => {
  return [
    "",
    title,
    ...(lines.length > 0 ? lines : ["none reported"]).map((line) => `  ${line}`),
  ];
};

export const buildDiagnosticsReport = (
  snapshotState: AsyncState<ControlSnapshot>,
  appVersion: string | null,
  hardwareHold: string | null,
  actionMessage?: string,
): string => {
  const header = [
    "Predator Ubuntu Sense diagnostics",
    `App version: ${appVersion ?? NOT_AVAILABLE}`,
    `Snapshot: ${snapshotState.status}`,
  ];

  if (hardwareHold !== null) {
    header.push(`Hardware write hold: ${hardwareHold}`);
  }

  if (actionMessage?.trim()) {
    header.push(`Last action: ${actionMessage}`);
  }

  if (snapshotState.error) {
    header.push(`Snapshot error: ${snapshotState.error}`);
  }

  const snapshot = snapshotState.data;

  if (!snapshot) {
    return header.join("\n");
  }

  const { system, runtime, capabilities, lighting, telemetry, diagnostics } =
    snapshot;

  return [
    ...header,
    ...toSection("System", [
      `Internal panel GPU: ${snapshot.display.internalPanelGpu ?? NOT_AVAILABLE}`,
      `Calibration running: ${snapshot.power.batteryCalibration ?? NOT_AVAILABLE}`,
      `Fan setting: ${snapshot.performance.fanMode ?? NOT_AVAILABLE}`,
      `Model: ${formatText(englishTranslator, system.model)}`,
      `BIOS: ${formatText(englishTranslator, system.biosVersion)}`,
      `Kernel: ${formatText(englishTranslator, system.kernel)}`,
      `OS: ${formatText(englishTranslator, system.osVersion)}`,
      `CPU: ${formatText(englishTranslator, system.cpuModel)}`,
      `GPU: ${formatText(englishTranslator, system.gpuModel)}`,
    ]),
    ...toSection(
      "Runtime",
      snapshotState.status === "success"
        ? Object.entries(runtime).map(([name, value]) => `${name}: ${value ?? "unknown"}`)
        : ["Unknown. Snapshot is stale."],
    ),
    ...toSection(
      "Capabilities",
      Object.entries(capabilities).map(
        ([name, capability]) => `${name}: ${describeCapability(capability)}`,
      ),
    ),
    ...toSection(
      "Lighting devices",
      lighting.devices.map(
        (device) => `${device.id}: ${describeCapability(device)}`,
      ),
    ),
    ...toSection(
      "Fans",
      telemetry.fans.map((fan) => `${fan.id}: ${fan.rpm ?? NOT_AVAILABLE}`),
    ),
    ...toSection("Diagnostics", diagnostics),
  ].join("\n");
};
