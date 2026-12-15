import assert from "node:assert/strict";
import { test } from "node:test";

import { getProfileLabel } from "../../../shared/utils/profile-label.utils.ts";
import { makePreset } from "../../../shared/utils/test-support.mjs";
import {
  describePreset,
  getDraftError,
  getPresetSupport,
} from "./preset-draft.utils.ts";
import {
  adoptSavedPreset,
  openDraft,
  reviseDraft,
} from "./preset-editor.utils.ts";

const unavailable = { available: false, reason: "No interface" };

const makeSnapshot = (capabilities = {}) => ({
  capabilities: {
    performanceProfile: unavailable,
    fanMode: unavailable,
    lighting: unavailable,
    batteryLimiter: unavailable,
    bootSound: unavailable,
    backlightTimeout: unavailable,
    fanManual: unavailable,
    fanCurve: unavailable,
    lcdOverride: unavailable,
    usbCharging: unavailable,
    ...capabilities,
  },
  lighting: { devices: [], rawState: null, zones: [], effects: [] },
  performance: {
    currentProfile: null,
    profiles: [{ id: "quiet", label: "Quiet", isCurrent: false }],
    fanMode: null,
    fanModes: [],
    fanSpeed: null,
  },
});

test("gated fan and keyboard entries run only when the snapshot offers them", () => {
  const preset = makePreset({
    profile: null,
    fanMode: "max",
    lighting: [{ device: "keyboard", color: "#ff0000", brightness: 50 }],
  });
  const snapshot = makeSnapshot({
    fanMode: { available: true, reason: null },
    lighting: { available: true, reason: null },
  });
  snapshot.performance.fanModes = ["auto", "max"];
  snapshot.lighting.devices = [{ id: "keyboard", available: true }];

  assert.equal(getPresetSupport(preset, snapshot).executableCount, 2);
});

test("a fully unsupported preset has nothing to execute", () => {
  const preset = makePreset({
    profile: null,
    fanMode: "auto",
    lighting: [{ device: "keyboard", color: "#ff0000", brightness: 50 }],
  });
  const support = getPresetSupport(preset, makeSnapshot());

  assert.equal(support.executableCount, 0);
  assert.deepEqual(support.unavailable, ["fan mode", "keyboard lighting"]);
});

test("a mixed preset reports what will and will not run", () => {
  const support = getPresetSupport(
    makePreset({ bootSound: true }),
    makeSnapshot({ performanceProfile: { available: true, reason: null } }),
  );

  assert.equal(support.executableCount, 1);
  assert.deepEqual(support.unavailable, ["boot sound"]);
});

test("names are limited to 80 trimmed code points", () => {
  const draft = (name) => ({ ...makePreset({ name }), id: null });

  assert.equal(getDraftError(draft(`  ${"😀".repeat(80)}  `)), null);
  assert.match(getDraftError(draft("a".repeat(81))), /80/);
  assert.match(getDraftError(draft("a\u0007b")), /control/);
  assert.match(getDraftError(draft("   ")), /name/);
});

test("profiles read with friendly labels and fall back to the raw ID", () => {
  assert.equal(getProfileLabel("performance"), "Turbo");
  assert.equal(getProfileLabel("balanced-performance"), "Performance");
  assert.equal(getProfileLabel("custom", "Custom mode"), "Custom mode");
  assert.equal(getProfileLabel("custom"), "custom");
  assert.match(
    describePreset(makePreset({ profile: "performance" })),
    /Profile Turbo/,
  );
});

test("the summary shows the lighting values being authorized", () => {
  const summary = describePreset(
    makePreset({
      lighting: [{ device: "keyboard", color: "#ff0000", brightness: 50 }],
    }),
  );

  assert.match(summary, /keyboard lighting #ff0000 at 50%/);
});

test("extended fields are reviewed, including zero and unsupported steps", () => {
  const row = makePreset({ profile: null, zones: [{ zone: 3, color: "#010203", brightness: 40 }],
    usbCharging: 0, lcdOverride: false, fanManual: { cpu: 56, gpu: 67 } });
  const snapshot = makeSnapshot({ lighting: { available: true }, usbCharging: { available: true } });
  snapshot.lighting.zones = [3];
  assert.deepEqual(getPresetSupport(row, snapshot).reviewedFeatures, ["lighting.keyboard.zone.3", "usbCharging"]);
  assert.match(describePreset(row), /CPU 56% GPU 67%/);
  assert.match(describePreset(row), /Zone 3 #010203 at 40%/);
  assert.match(describePreset(row), /USB charging Off/);
  assert.match(getDraftError({ ...row, fanMode: "max" }), /fan mode/);
  assert.match(getDraftError({ ...row, keyboardEffect: { effect: "wave" } }), /zones/);
});

test("a finished save does not overwrite newer edits", () => {
  const sent = openDraft();
  const ticket = { draftKey: sent.draftKey, revision: sent.revision };
  const edited = reviseDraft(sent, { ...sent.draft, name: "Typed later" });
  const adopted = adoptSavedPreset(edited, ticket, makePreset());

  assert.equal(adopted.draft.name, "Typed later");
  assert.equal(adopted.original.name, "Work");
  // The new draft takes the ID, so the next save updates instead of creating.
  assert.equal(adopted.draft.id, "preset-1");
});

test("a finished save leaves a different draft alone", () => {
  const sent = openDraft();
  const ticket = { draftKey: sent.draftKey, revision: sent.revision };
  const other = openDraft();

  assert.equal(adoptSavedPreset(other, ticket, makePreset()), other);
});

test("an unchanged draft adopts the saved record", () => {
  const sent = openDraft();
  const adopted = adoptSavedPreset(sent, sent, makePreset());

  assert.equal(adopted.draft.id, "preset-1");
  assert.equal(adopted.draft.name, "Work");
});
