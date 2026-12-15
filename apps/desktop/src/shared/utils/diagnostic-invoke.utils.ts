import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { getErrorMessage } from "./error-message.utils";

type Phase = "start" | "result" | "error" | "blocked" | "readback";

export const recordValidationEvent = (
  action: string, phase: Phase, detail: Record<string, unknown>,
): void => {
  // Logging failure must never affect the operation.
  void tauriInvoke("record_validation_event", { action, phase, detail }).catch(() => {});
};

const safeFields = new Set([
  "profile", "profileId", "mode", "cpu", "gpu", "zone", "color",
  "brightness", "speed", "direction", "effect", "target", "device",
  "enabled", "level", "running", "language", "pollIntervalSeconds",
  "startOnLogin", "reapplyOnResume", "fanMode", "fanManual",
  "batteryLimiter", "bootSound", "backlightTimeout", "lcdOverride",
  "usbCharging", "lighting", "zones", "keyboardEffect", "reviewedFeatures",
  "confirmedProfile", "confirmFanEffects", "preferences", "preset",
  "curve", "points", "policy", "temperature", "percent",
]);

// Omit preset names, arbitrary text, confirmation tokens and unrelated data.
const safeParameters = (value: unknown, depth = 0): unknown => {
  if (depth > 5) return undefined;
  if (typeof value === "boolean" || typeof value === "number" || value === null) return value;
  if (typeof value === "string") return value.slice(0, 80);
  if (Array.isArray(value)) return value.slice(0, 24).map((item) => safeParameters(item, depth + 1));
  if (typeof value !== "object" || value === null) return undefined;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => safeFields.has(key))
    .map(([key, item]) => [key, safeParameters(item, depth + 1)]));
};

export const invoke = async <T>(
  command: string, args?: Record<string, unknown>,
): Promise<T> => {
  const action = !command.startsWith("get_") && !command.startsWith("list_");
  const start = performance.now();
  if (action) recordValidationEvent(command, "start", { parameters: safeParameters(args) });
  try {
    const result = await tauriInvoke<T>(command, args);
    if (action) {
      const object = result && typeof result === "object" ? result as Record<string, unknown> : null;
      const message = typeof result === "string" ? result : object?.message;
      const steps = Array.isArray(object?.steps) ? object.steps.map((step) => ({
        feature: step.feature, success: step.success, message: step.message,
      })) : undefined;
      recordValidationEvent(command, "result", { durationMs: Math.round(performance.now() - start), message, steps });
    }
    return result;
  } catch (error) {
    if (command !== "get_control_snapshot") recordValidationEvent(command, "error", {
      durationMs: Math.round(performance.now() - start), error: getErrorMessage(error),
    });
    throw error;
  }
};
