import assert from "node:assert/strict";
import { test } from "node:test";

import { deferred, makePreset, settle } from "../../utils/test-support.mjs";
import { createControlActionStore } from "../use-control-action/control-action.utils.ts";
import { createPresetLibrary } from "./preset-library.utils.ts";

// An in-memory backend whose calls can be overridden per test.
const setup = (stored = [makePreset()]) => {
  const backend = { stored, calls: { save: [], remove: [], apply: [] } };
  const services = {
    list: async () => backend.stored.map((preset) => ({ ...preset })),
    save: async (input) => {
      backend.calls.save.push(input);
      const preset = { ...input, id: input.id ?? "preset-new" };
      backend.stored = [
        ...backend.stored.filter((item) => item.id !== preset.id),
        preset,
      ];

      return preset;
    },
    remove: async (id) => {
      backend.calls.remove.push(id);
      backend.stored = backend.stored.filter((item) => item.id !== id);

      return { message: "Preset deleted." };
    },
    apply: async (preset) => {
      backend.calls.apply.push(preset);

      return {
        message: "Applied 1 of 1 changes.",
        steps: [{ feature: "profile", success: true, message: "ok" }],
      };
    },
  };
  const actions = createControlActionStore(async () => {});
  const library = createPresetLibrary(services, actions.runAction);
  const row = () => library.getState().presetsState.data[0];

  return { backend, services, actions, library, row };
};

const newInput = () => ({ ...makePreset({ name: "New" }), id: null });

test("apply sends the listed row itself", async () => {
  const { backend, library, row } = setup();
  await library.reload();
  const listed = row();
  await library.apply(listed);

  assert.equal(backend.calls.apply[0], listed);
  assert.equal(library.getState().applyReport.presetName, "Work");
});

test("a row that is no longer listed cannot be applied", async () => {
  const { backend, library, row } = setup();
  await library.reload();
  const displayed = row();
  await library.reload();
  await library.apply(displayed);

  assert.equal(backend.calls.apply.length, 0);
});

test("a failed reload after saving keeps rows but disables apply", async () => {
  const { backend, services, actions } = setup();
  let isListBroken = false;
  const library = createPresetLibrary(
    {
      ...services,
      list: async () => {
        if (isListBroken) {
          throw "disk error";
        }

        return services.list();
      },
    },
    actions.runAction,
  );
  await library.reload();
  const stale = library.getState().presetsState.data[0];
  isListBroken = true;
  await library.save({ ...stale, profile: "performance" }, 1);
  await library.apply(stale);

  assert.equal(library.getState().presetsState.status, "error");
  assert.equal(library.getState().presetsState.data[0], stale);
  assert.equal(actions.getState().feedback.tone, "error");
  assert.equal(backend.calls.apply.length, 0);
});

test("a stale rejection reloads and requires a confirmed review", async () => {
  const { backend, services, actions } = setup();
  let attempts = 0;
  const library = createPresetLibrary(
    {
      ...services,
      apply: async (preset) => {
        attempts += 1;

        if (attempts === 1) {
          backend.stored = [makePreset({ profile: "performance" })];
          throw "PRESET_STALE: stored preset differs";
        }

        return services.apply(preset);
      },
    },
    actions.runAction,
  );
  const row = () => library.getState().presetsState.data[0];
  await library.reload();
  await library.apply(row());

  assert.equal(row().profile, "performance");
  assert.deepEqual(library.getState().reviewRequiredIds, ["preset-1"]);
  assert.notEqual(library.getState().notice, null);
  assert.equal(actions.getState().hardwareHold, null);

  await library.apply(row());
  assert.equal(attempts, 1);

  library.confirmReview("preset-1");
  assert.equal(attempts, 1);
  await library.apply(row());
  assert.equal(attempts, 2);
  assert.equal(backend.calls.apply[0].profile, "performance");
});

test("the apply report survives reloads until dismissed", async () => {
  const { services, actions } = setup();
  const pending = deferred();
  const library = createPresetLibrary(
    { ...services, apply: () => pending.promise },
    actions.runAction,
  );
  await library.reload();
  const applying = library.apply(library.getState().presetsState.data[0]);
  // Returning to the page reloads the list while the apply is pending.
  await library.reload();
  pending.resolve({
    message: "Applied 0 of 1 changes.",
    steps: [{ feature: "profile", success: false, message: "Rejected." }],
  });
  await applying;
  await library.reload();

  assert.equal(library.getState().applyReport.result.steps.length, 1);
  library.dismissReport();
  assert.equal(library.getState().applyReport, null);
});

// Creation that is stored but reported as unconfirmed.
const setupUncertainCreate = () => {
  const context = setup([]);
  const flags = { isListBroken: false, saves: 0 };
  const library = createPresetLibrary(
    {
      ...context.services,
      list: async () => {
        if (flags.isListBroken) {
          throw "disk error";
        }

        return context.services.list();
      },
      save: async (input) => {
        flags.saves += 1;
        await context.services.save(input);
        throw "STORAGE_UNCERTAIN: sync failed";
      },
    },
    context.actions.runAction,
  );

  return { ...context, flags, library };
};

test("reconciliation does not adopt a different manual pair or zone order", async () => {
  const { backend, flags, library } = setupUncertainCreate();
  await library.reload();
  flags.isListBroken = true;
  const first = { zone: 1, brightness: 50, color: "#123456" };
  const second = { ...first, zone: 2 };
  const input = { ...newInput(), fanManual: { cpu: 60, gpu: 70 }, zones: [first, second] };
  await library.save(input, 8, null);
  const created = backend.stored[0];
  backend.stored = [
    { ...created, fanManual: { cpu: 60, gpu: 71 } },
    { ...created, id: "another", zones: [second, first] },
  ];
  flags.isListBroken = false;
  await library.reload();
  assert.equal(library.getState().reconciledDraft, null);
});

test("an unconfirmed creation is linked to the stored record", async () => {
  const { actions, flags, library } = setupUncertainCreate();
  await library.reload();
  const result = await library.save(newInput(), 7);

  assert.equal(result, null);
  assert.equal(flags.saves, 1);
  assert.equal(actions.getState().feedback.tone, "error");
  assert.equal(library.getState().isStorageUncertain, false);
  assert.deepEqual(library.getState().reconciledDraft, {
    draftKey: 7,
    presetId: "preset-new",
  });
});

test("saving stays blocked until an unconfirmed creation is read back", async () => {
  const { backend, flags, library } = setupUncertainCreate();
  await library.reload();
  flags.isListBroken = true;
  await library.save(newInput(), 7);
  await library.save(newInput(), 7);
  await library.remove(makePreset({ id: "preset-new" }));

  assert.equal(library.getState().isStorageUncertain, true);
  assert.equal(flags.saves, 1);
  assert.equal(backend.calls.remove.length, 0);

  flags.isListBroken = false;
  await library.reload();
  await settle();
  assert.equal(library.getState().isStorageUncertain, false);
  assert.equal(library.getState().reconciledDraft.presetId, "preset-new");
});

test("a delete confirmation cannot switch to a reloaded row with the same ID", async () => {
  const { backend, library, row, services } = setup();
  let expected;
  services.remove = async (id, original) => {
    expected = original;
    backend.calls.remove.push(id);
    return { message: "Deleted" };
  };
  await library.reload();
  const displayed = row();
  backend.stored = [{ ...displayed, usbCharging: 10 }];
  await library.reload();
  assert.equal(await library.remove(displayed), false);
  assert.deepEqual(backend.calls.remove, []);
  const current = row();
  assert.equal(await library.remove(current), true);
  assert.deepEqual(backend.calls.remove, [current.id]);
  assert.equal(expected, current);
});

test("apply forwards only the reviewed subset alongside the full saved row", async () => {
  const { library, row, services } = setup([makePreset({ bootSound: false })]);
  let received;
  services.apply = async (...args) => {
    received = args;
    return { message: "Partial", steps: [
      { feature: "profile", success: true, message: "ok" },
      { feature: "bootSound", success: false, message: "UNSUPPORTED: not reviewed" },
    ] };
  };
  await library.reload();
  const original = row();
  await library.apply(original, ["profile"], null);
  await library.apply(original, ["profile"], "balanced");
  assert.equal(received, undefined);
  await library.apply(original, ["profile"], "quiet");
  assert.deepEqual(received, [original, ["profile"], "quiet"]);
});
