import assert from "node:assert/strict";
import { test } from "node:test";

import { findUncertainMutation } from "../../utils/backend-error.utils.ts";
import { createControlActionStore } from "./control-action.utils.ts";

const request = (action, change = {}) => ({
  key: "action",
  isHardwareWrite: true,
  action,
  describe: () => ({ tone: "success", message: "done" }),
  ...change,
});

const assertWritesBlocked = async (store) => {
  let calls = 0;
  const result = await store.runAction(
    request(async () => {
      calls += 1;
    }),
  );

  assert.equal(result, null);
  assert.equal(calls, 0);
};

test("a rejected write does not lock hardware controls", async () => {
  const store = createControlActionStore(async () => {});
  await store.runAction(request(() => Promise.reject("Unsupported.")));

  assert.equal(store.getState().hardwareHold, null);
  assert.equal(store.getState().feedback.tone, "error");
});

test("an uncertain write stays locked after refresh and dismissal", async () => {
  let refreshes = 0;
  const store = createControlActionStore(async () => {
    refreshes += 1;
  });
  await store.runAction(
    request(() => Promise.reject("MUTATION_UNCERTAIN: timed out")),
  );
  store.dismissFeedback();

  assert.equal(refreshes, 1);
  assert.equal(store.getState().pendingAction, null);
  assert.equal(store.getState().hardwareHold, "MUTATION_UNCERTAIN: timed out");
  await assertWritesBlocked(store);
  assert.equal(refreshes, 1);
});

test("an uncertain preset step locks hardware controls", async () => {
  const store = createControlActionStore(async () => {});
  await store.runAction(
    request(
      async () => ({
        message: "Applied 0 of 2 changes.",
        steps: [
          {
            feature: "profile",
            success: false,
            message: "MUTATION_UNCERTAIN: timed out",
          },
          { feature: "boot sound", success: false, message: "SKIPPED: held" },
        ],
      }),
      { findUncertainty: findUncertainMutation },
    ),
  );

  assert.equal(store.getState().hardwareHold, "MUTATION_UNCERTAIN: timed out");
  await assertWritesBlocked(store);
});

test("non-hardware actions still run while hardware is locked", async () => {
  const store = createControlActionStore(async () => {});
  await store.runAction(
    request(() => Promise.reject("MUTATION_UNCERTAIN: timed out")),
  );
  const result = await store.runAction(
    request(async () => "saved", { isHardwareWrite: false }),
  );

  assert.equal(result, "saved");
  assert.notEqual(store.getState().hardwareHold, null);
});
