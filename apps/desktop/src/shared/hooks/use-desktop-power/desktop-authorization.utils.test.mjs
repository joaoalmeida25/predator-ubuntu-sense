import assert from "node:assert/strict";
import { test } from "node:test";

import { createStartupAuthorization, desktopAuthorizationGates } from "./desktop-authorization.utils.ts";

const closed = {
  snapshot: "success",
  hardwareHold: null,
  pendingAction: null,
  active: false,
  busy: false,
  connecting: false,
};

test("initialization waits for the first snapshot and repeated effects cannot request again", () => {
  const startup = createStartupAuthorization();
  assert.equal(startup.shouldRequest("idle", false), false);
  assert.equal(startup.shouldRequest("loading", false), false);
  assert.equal(startup.shouldRequest("success", true), true);
  assert.equal(startup.shouldRequest("success", true), false);
  assert.equal(startup.shouldRequest("loading", false), false);
  assert.equal(startup.shouldRequest("success", true), false);
});

test("manual authorization or a visibility transition retires the initial decision", () => {
  const startup = createStartupAuthorization();
  startup.consume();
  assert.equal(startup.shouldRequest("success", true), false);
});

test("an ineligible initial snapshot cannot trigger authorization on a later poll", () => {
  for (const [snapshot, eligible] of [["error", true], ["success", false]]) {
    const startup = createStartupAuthorization();
    assert.equal(startup.shouldRequest(snapshot, eligible), false);
    assert.equal(startup.shouldRequest("success", true), false);
  }
});

test("cancellation and expiry offer explicit authorization without unlocking writes or retrying", () => {
  const startup = createStartupAuthorization();
  assert.equal(startup.shouldRequest("success", true), true);
  const closedGates = { canAuthorize: true, canWrite: false, canUseExplicitAction: true };
  assert.deepEqual(desktopAuthorizationGates(closed), closedGates);
  assert.equal(startup.shouldRequest("success", true), false);
  assert.deepEqual(desktopAuthorizationGates({ ...closed, active: true }), {
    canAuthorize: false, canWrite: true, canUseExplicitAction: true,
  });
  assert.deepEqual(desktopAuthorizationGates(closed), closedGates);
  assert.equal(startup.shouldRequest("success", true), false);
});

test("snapshot, hold, and operation gates apply to authorization and writes", () => {
  for (const active of [false, true]) {
    for (const blocked of [
      { snapshot: "idle" },
      { snapshot: "loading" },
      { snapshot: "error" },
      { hardwareHold: "unknown" },
      { hardwareHold: "held" },
      { pendingAction: "calibration" },
      { busy: true },
      { connecting: true },
    ]) {
      assert.deepEqual(desktopAuthorizationGates({ ...closed, active, ...blocked }), {
        canAuthorize: false, canWrite: false, canUseExplicitAction: false,
      });
    }
  }
});
