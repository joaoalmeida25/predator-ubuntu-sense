import { toProfileParam } from "../utils/profile-label.utils.ts";
import type { MessageKey } from "./en-us.dictionary.ts";
import { toDeviceParam, toFanModeParam } from "./label.utils.ts";
import type { LocalizedMessage, Translator } from "./translator.utils.ts";

export interface TechnicalText {
  text: string;
  // The untranslated message, when `text` is not that same message.
  original: string | null;
  // False when part of the meaning is only in `original`. It must then be shown
  // together with `text`, outside the advanced diagnostics too.
  isExact: boolean;
}

// Fixed sentences from the backend and from this app. This only chooses words:
// what a control may do always comes from the capability flags, never from here.
const EXACT = new Map<string, MessageKey>([
  ["MUTATION_UNCERTAIN: Hardware outcome unresolved. Stop writes and request administrator review.", "tech.hold.unresolved"],
  ["Hardware writes are held. See Settings for administrator recovery steps.", "tech.hold.held"],
  ["Hardware hold status unknown. An administrator must verify the protected state, pending requests and any earlier operation.", "tech.hold.unknown"],
  ["Hardware hold status unknown. Writes require a trusted administrator preflight.", "tech.hold.unknown"],
  ["Hardware hold status unknown. Snapshot unavailable.", "tech.hold.snapshot"],

  ["Candidate control. Disabled in this build pending hardware validation.", "tech.gated"],
  ["Candidate lighting needs PREDATOR_ENE_RGB_VALIDATION=1 when predator-core is compiled. Disabled in this build.", "tech.gatedLighting"],
  ["ENE lighting validation is disabled in this build", "tech.gatedLighting"],
  ["ENE accessory validation is disabled in this build", "tech.gatedLighting"],
  ["Required driver interface is unavailable.", "tech.driverMissing"],
  ["No compatible driver interface appeared.", "tech.driverMissing"],
  ["No predator_sense or nitro_sense directory.", "tech.driverMissing"],
  ["Conflicting predator_sense and nitro_sense directories.", "tech.driverConflict"],
  ["Driver directory identity could not be verified.", "tech.driverIdentity"],
  ["Cannot read a supported value.", "tech.unreadable"],
  ["Cannot read a supported value or choices.", "tech.unreadable"],
  ["Missing validated setting or driver information.", "tech.unreadable"],
  ["Missing validated fan or driver information.", "tech.unreadable"],
  ["Missing validated calibration or driver information.", "tech.unreadable"],
  ["Manual mode needs the validated fan interface.", "tech.unreadable"],
  ["Driver attribute is read-only.", "tech.readOnly"],
  ["This attribute is supported only under predator_sense.", "tech.predatorOnly"],
  ["Expected ENE keyboard controller not confirmed.", "tech.keyboardMissing"],
  ["Missing the expected keyboard controller.", "tech.keyboardMissing"],
  ["Missing the expected lighting controller.", "tech.keyboardMissing"],
  ["Lighting button writes are blocked. There is no verified static report for PHN16-73, and an animation hung the bus on another model. Only the explicit probe is offered.", "tech.buttonBlocked"],
  ["Button output and all accessory animations are blocked. Lighting has no visual readback.", "tech.accessoryBlocked"],
  ["Fan curve runtime blocked. predator_sense/fan_speed has no documented watchdog or deadman, so a crash, kill, hang, suspend or reboot could leave a manual pair with nothing restoring firmware control.", "tech.curveBlocked"],
  ["Fan curve runtime blocked. Every fan write needs interactive administrator authentication, and no unattended route may be added.", "tech.curveAuthorization"],
  ["No documented GPU MUX interface exists for PHN16-73, so switching is not offered. LCD override is panel overdrive and does not switch GPUs. The panel route is a read-only observation.", "tech.gpuMux"],
  ["PHN16-73 launch key 425 uses an optional GNOME Wayland shortcut (XF86Presentation). No in-app key reader. Shortcut delivery is unverified.", "tech.predatorSenseKey"],
  ["Unique Acer EC HID 1025:174B identity not verified. See hotkey status.", "tech.modeKeyIdentity"],
  ["Acer EC HID device 1025:174B unconfirmed.", "tech.modeKeyIdentity"],
  ["No existing unprivileged read access to the dedicated mode key device.", "tech.modeKeyAccess"],
  ["Existing unprivileged read access to the mode key node is required.", "tech.modeKeyAccess"],
  ["Predator limiter changes require confirmed idle calibration.", "tech.calibrationActive"],
  ["Limiter changes require confirmed idle calibration on Predator.", "tech.calibrationActive"],
  ["Missing validated Acer provider, current profile or exact choices.", "tech.profileProvider"],
  ["Unique Acer profile provider and matching ACPI state not verified.", "tech.profileProvider"],
  ["Profile changes require confirmed AC power.", "tech.profileAc"],
  ["Profile changes require confirmed AC power", "tech.profileAc"],
  ["Confirm Auto fans first. Quiet and Eco request Auto before changing profiles.", "tech.profileAutoFans"],
  ["Confirm Auto fans first. Quiet and Eco request Auto before switching profiles.", "tech.profileAutoFans"],
  ["Unavailable on fresh preflight. Refresh before changing settings.", "tech.preflight"],
  ["AUTH_DENIED: Authorization cancelled or denied.", "tech.authorization"],
  ["Desktop controls are busy.", "settings.controlsBusy"],
  ["Another hardware operation is in progress.", "settings.controlsBusy"],
  ["SESSION_CLOSED: Desktop authorization ended.", "tech.desktopSessionClosed"],
  ["A trusted predatorctl installation is required.", "tech.installation"],
  ["Trusted predatorctl, predator-helper and pkexec installations are required.", "tech.installation"],
  ["Matching administrator-authenticated policy required.", "tech.installation"],
  ["Missing or incompatible helper response. Install matching companions.", "tech.installation"],
  ["Incompatible build gates. Install matching desktop, CLI and helper builds.", "tech.installation"],
  ["Cannot establish the installed predatorctl identity.", "tech.installation"],
  ["Empty response from predatorctl.", "tech.response"],
  ["Backend task interrupted.", "tech.response"],

  ["Battery calibration start accepted and read back as running. Keep AC connected until it finishes. The application does not supervise the cycle.", "tech.calibration.started"],
  ["Battery calibration stop read back as not running.", "tech.calibration.stopped"],
  ["Cannot read the current battery calibration state.", "tech.calibration.unreadable"],
  ["Battery calibration already reads as running.", "tech.calibration.running"],
  ["Battery calibration needs AC power confirmed online for the whole cycle.", "tech.calibration.ac"],
  ["Turn the battery limiter off first. Its interaction with calibration is undocumented.", "tech.calibration.limiter"],
  ["Cannot confirm the battery limiter is off.", "tech.calibration.limiterUnknown"],
  ["Battery calibration start needs explicit confirmation.", "tech.calibration.confirm"],

  ["Lighting report accepted by the device transport. The visual result is not verified.", "lighting.accepted"],

  ["Application data must belong to this user and deny group and other writes.", "tech.storage.permissions"],
  ["Invalid application directory.", "tech.storage.directory"],
  ["Missing application directory.", "tech.storage.directory"],
  ["Application directory disappeared.", "tech.storage.directory"],
  ["Application directory replaced.", "tech.storage.directory"],
  ["Expected a regular application data file.", "tech.storage.file"],
  ["Invalid or oversized application data file.", "tech.storage.file"],
  ["Application data exceeds size limit.", "tech.storage.file"],
  ["Cannot lock application data. Retry shortly.", "tech.storage.busy"],
  ["Application data changed during access.", "tech.storage.changed"],

  ["PRESET_STALE: Preset changed or was deleted. Reload and review the saved row.", "tech.preset.stale"],
  ["PRESET_STALE: Cannot create a preset from an edit request.", "tech.preset.stale"],
  ["Reopen the preset before saving.", "tech.preset.stale"],
  ["Preset deleted.", "tech.preset.deleted"],
  ["Preset deleted. The preset list could not be reloaded, so applying is disabled until it is.", "tech.preset.deletedNotReloaded"],
  ["Identical preset already saved. Reload and review the existing row.", "tech.preset.duplicate"],
  ["Limit of 100 presets reached.", "tech.preset.limit"],
  ["Preset not found.", "tech.preset.missing"],
  ["UNSUPPORTED: Unavailable at review or preflight. No request sent.", "tech.preset.unsupported"],
  ["SKIPPED: Previous mutation unresolved.", "tech.preset.skippedHold"],
  ["SKIPPED: Authorization cancelled or denied.", "tech.preset.skippedAuthorization"],
  ["SKIPPED: A previous step failed. Review before overriding fan speeds.", "tech.preset.skippedFailure"],
  ["SKIPPED: Curve stored with this preset for reference only. No fan runtime.", "tech.preset.skippedCurve"],

  ["Session preferences saved. No hardware changes.", "tech.session.saved"],
  ["Session review skipped. Cannot confirm that hardware writes are clear of a hold.", "tech.session.skippedHold"],
  ["Session review skipped. The approved preset is missing, changed or unavailable.", "tech.session.skippedPreset"],
  ["Trusted gdbus unavailable. Resume monitoring is off.", "tech.session.monitor"],
  ["Resume monitor stopped or expired. Reopen the app to start a new session.", "tech.session.monitor"],
  ["Resume signal stream closed or exceeded its limit. Monitoring stopped.", "tech.session.monitor"],
  ["Reload session configuration before monitoring.", "tech.session.conflict"],
  ["Session choices changed. Reload and review.", "tech.session.conflict"],
  ["Session unavailable.", "tech.session.conflict"],
  ["Approval requires available settings and no hardware hold.", "tech.session.approval"],
  ["Install a trusted desktop build before enabling login launch.", "tech.session.install"],
  ["Different login entry found. It was left untouched.", "tech.session.otherEntry"],

  ["Curve limits need hysteresis 1–10 °C, dwell 5–300 s, stale limit 2–30 s and maximum temperature 75–95 °C.", "tech.curve.limits"],
  ["Temperatures must rise and fan speed must not fall.", "tech.curve.order"],
  ["The last point must reach 100%.", "tech.curve.last"],

  ["linuwu_sense module not detected.", "tech.diagnostic.linuwu"],
  ["Platform profile choices missing.", "tech.diagnostic.choices"],
  ["DAMX service state unknown.", "tech.diagnostic.damx"],
  ["Legacy acer-rgb utility or character device missing.", "tech.diagnostic.legacyRgb"],
  ["Legacy RGB service state unknown.", "tech.diagnostic.legacyRgbService"],
  ["No readable hwmon fan channels found.", "tech.diagnostic.fans"],
  ["CPU temperature unavailable.", "tech.diagnostic.cpuTemperature"],
  ["GPU temperature unavailable.", "tech.diagnostic.gpuTemperature"],
  ["Root filesystem capacity unavailable.", "tech.diagnostic.rootStorage"],
  ["Battery calibration reads as running without confirmed AC power. Reconnect AC or stop calibration explicitly.", "tech.diagnostic.calibrationAc"],

  ["Stop hardware requests from every client. Do not retry the failed request or replay a preset.", "tech.recovery.stop"],
  ["Record the error, feature, requested value, preset step results and the time.", "tech.recovery.record"],
  ["Ask an administrator to follow the operator review in docs/backend-control.md. This application has no reset command and cannot clear the hold.", "tech.recovery.administrator"],
  ["After documented reconciliation, reopen the application, refresh and make any further change as a new explicit decision.", "tech.recovery.reopen"],
  ["The fan setting cannot be read. Treat it as possibly manual until an administrator confirms otherwise.", "tech.recovery.fanUnreadable"],
  ["Battery calibration reports running. Keep AC connected until it finishes or stop it with a separate explicit request.", "tech.recovery.calibration"],
  ["Stopping calibration from this application also waits for the hold to be reconciled.", "tech.recovery.calibrationHeld"],
]);

const TOGGLE_NAMES = new Map<string, MessageKey>([
  ["Battery limiter", "setting.batteryLimiter"],
  ["Boot animation sound", "setting.bootSound"],
  ["Backlight timeout", "setting.backlightTimeout"],
  ["LCD override", "setting.lcdOverride"],
]);

interface Pattern {
  expression: RegExp;
  toMessage: (groups: string[]) => LocalizedMessage;
}

// Sentences with values. Every value the original carries is kept.
const PATTERNS: Pattern[] = [
  {
    expression: /^(Battery limiter|Boot animation sound|Backlight timeout|LCD override) (enabled|disabled)$/,
    toMessage: ([name, state]) => ({
      key: "tech.result.toggle",
      params: {
        name: { key: TOGGLE_NAMES.get(name) ?? "common.unknown" },
        state: { key: state === "enabled" ? "common.enabled" : "common.disabled" },
      },
    }),
  },
  {
    expression: /^USB charging threshold set to (\d+)$/,
    toMessage: ([level]) => ({ key: "tech.result.usb", params: { level } }),
  },
  {
    expression: /^Performance profile changed to '([^']+)' \([^)]*\)\. Fan cache reads Auto\. Verify cooling independently\.$/,
    toMessage: ([profile]) => ({
      key: "tech.result.profile",
      params: { profile: toProfileParam(profile) },
    }),
  },
  {
    expression: /^Driver fan setting changed to '([^']+)' \(CPU (\d+), GPU (\d+)\)$/,
    toMessage: ([mode, cpu, gpu]) => ({
      key: "tech.result.fan",
      params: { mode: toFanModeParam(mode), cpu, gpu },
    }),
  },
  {
    expression: /^(lid|button) — Target probe completed\. The controller listed the target and returned a matching capability response\. No lighting report was sent and nothing visual is verified\.$/,
    toMessage: ([device]) => ({
      key: "tech.probed",
      params: { device: toDeviceParam(device) },
    }),
  },
  {
    expression: /^Manual fan values must be between (\d+) and (\d+)\.$/,
    toMessage: ([min, max]) => ({ key: "tech.fanRange", params: { min, max } }),
  },
  {
    expression: /^A curve needs (\d+)–(\d+) points\.$/,
    toMessage: ([min, max]) => ({ key: "tech.curve.count", params: { min, max } }),
  },
  {
    expression: /^Curve points need (\d+)–(\d+) °C and (\d+)–(\d+)%\.$/,
    toMessage: ([minTemperature, maxTemperature, minPercent, maxPercent]) => ({
      key: "tech.curve.range",
      params: { minTemperature, maxTemperature, minPercent, maxPercent },
    }),
  },
  {
    expression: /^Preset "(.*)" saved\.$/s,
    toMessage: ([name]) => ({ key: "tech.preset.saved", params: { name } }),
  },
  {
    expression: /^Preset "(.*)" was saved\. The preset list could not be reloaded, so applying is disabled until it is\.$/s,
    toMessage: ([name]) => ({
      key: "tech.preset.savedNotReloaded",
      params: { name },
    }),
  },
  {
    expression: /^"(.*)" changed or was deleted after it was listed\. Nothing was applied\. Review the reloaded list before applying\.$/s,
    toMessage: ([name]) => ({ key: "tech.preset.staleNotice", params: { name } }),
  },
  {
    expression: /^Applied (\d+) of (\d+) changes\.$/,
    toMessage: ([count, total]) => ({
      key: "tech.preset.applied",
      params: { count, total },
    }),
  },
  {
    expression: /^MUTATION_UNCERTAIN: Confirmed (\d+) of (\d+) changes\. Stop and request administrator review\.$/,
    toMessage: ([count, total]) => ({
      key: "tech.preset.uncertain",
      params: { count, total },
    }),
  },
  {
    expression: /^(Login|Resume) · No changes made\. Review “(.*)” in Presets and apply explicitly if still appropriate\.$/s,
    toMessage: ([event, name]) => ({
      key: event === "Login" ? "tech.session.login" : "tech.session.resume",
      params: { name },
    }),
  },
  {
    expression: /^The driver reports fan setting CPU (\d+)%, GPU (\d+)%\. The hold also blocks the return to automatic from this application\. The administrator should use the restoration procedure prepared before the session, then reconcile the hold\.$/,
    toMessage: ([cpu, gpu]) => ({
      key: "tech.recovery.fanHeld",
      params: { cpu, gpu },
    }),
  },
  {
    expression: /^A (\w+) fan setting \(CPU (\d+)%, GPU (\d+)%\) remains with nothing supervising it\. Choose automatic to return control to the firmware\.$/,
    toMessage: ([mode, cpu, gpu]) => ({
      key: "tech.recovery.fanRemains",
      params: { mode: toFanModeParam(mode), cpu, gpu },
    }),
  },
];

interface Category {
  matches: (message: string) => boolean;
  key: MessageKey;
}

const startsWith =
  (prefix: string) =>
  (message: string): boolean =>
    message.startsWith(prefix);

// Fixed prefixes and endings tell the kind of message, but the details are
// free text. The order matters: the first match wins.
const CATEGORIES: Category[] = [
  {
    matches: (message) =>
      message.startsWith("STORAGE_UNCERTAIN:") &&
      message.endsWith("A matching preset is stored, and the editor now points to it."),
    key: "tech.storage.linked",
  },
  {
    matches: (message) =>
      message.startsWith("STORAGE_UNCERTAIN:") &&
      message.endsWith("The preset list was reloaded. Check it before trying again."),
    key: "tech.storage.reloaded",
  },
  {
    matches: (message) =>
      message.startsWith("STORAGE_UNCERTAIN:") &&
      message.endsWith("Saving and deleting are also blocked."),
    key: "tech.storage.blocked",
  },
  { matches: startsWith("STORAGE_UNCERTAIN:"), key: "tech.storage.uncertain" },
  { matches: startsWith("MUTATION_UNCERTAIN:"), key: "tech.hold.unresolved" },
  { matches: startsWith("PRESET_STALE:"), key: "tech.preset.stale" },
  { matches: startsWith("AUTH_DENIED:"), key: "tech.authorization" },
  { matches: startsWith("SESSION_CLOSED:"), key: "tech.desktopSessionClosed" },
  { matches: startsWith("UNSUPPORTED:"), key: "tech.preset.unsupported" },
  { matches: startsWith("SKIPPED:"), key: "tech.preset.skipped" },
  { matches: startsWith("REJECTED:"), key: "tech.rejected" },
  { matches: startsWith("Cannot access application data ("), key: "tech.storage.access" },
  {
    matches: (message) => /^Invalid [\w.-]+\. Original file preserved\.$/.test(message),
    key: "tech.storage.file",
  },
  { matches: startsWith("Cannot monitor resume ("), key: "tech.session.monitor" },
  { matches: startsWith("Cannot verify the driver directory ("), key: "tech.driverIdentity" },
  { matches: startsWith("Invalid predatorctl snapshot ("), key: "tech.response" },
  { matches: startsWith("ENE 0CF2:5130 metadata:"), key: "tech.keyboardMissing" },
  { matches: startsWith("EC 1025:174B metadata:"), key: "tech.modeKeyIdentity" },
];

const findExact = (message: string): LocalizedMessage | null => {
  const key = EXACT.get(message);

  if (key) {
    return { key };
  }

  for (const { expression, toMessage } of PATTERNS) {
    const match = expression.exec(message);

    if (match) {
      return toMessage(match.slice(1));
    }
  }

  return null;
};

export const describeTechnical = (
  i18n: Translator,
  message: string,
): TechnicalText => {
  const trimmed = message.trim();
  const exact = findExact(trimmed);

  if (exact) {
    const text = i18n.t(exact.key, exact.params);

    return { text, original: text === trimmed ? null : trimmed, isExact: true };
  }

  const category = CATEGORIES.find(({ matches }) => matches(trimmed));

  return {
    text: i18n.t(category?.key ?? "tech.unknown"),
    original: trimmed || null,
    isExact: false,
  };
};

// An unavailable control without a reason is simply not supported.
export const describeReason = (
  i18n: Translator,
  reason: string | null,
): TechnicalText => {
  return reason?.trim()
    ? describeTechnical(i18n, reason)
    : { text: i18n.t("tech.unsupported"), original: null, isExact: true };
};
