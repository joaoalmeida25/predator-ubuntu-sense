import assert from "node:assert/strict";
import { test } from "node:test";
import { createTranslator } from "../../../shared/i18n/translator.utils.ts";
import { getStorageSummary, measureDrive } from "./storage-summary.utils.ts";

const i18n = createTranslator("pt-BR");
const volume = (id, overrides = {}) => ({
  id, label: null, mountPoint: "/mnt/" + id,
  totalBytes: 100, usedBytes: 40, availableBytes: 50, usagePercent: 40,
  ...overrides,
});
const summary = (volumes, totalBytes = 200) =>
  getStorageSummary(i18n, {
    storagePhysicalTotalBytes: totalBytes,
    storageDevices: [{ id: "disk", model: "Disk", totalBytes, volumes }],
    storageTotalBytes: null, storageAvailableBytes: null,
  }).drives[0];

test("distinct partitions with identical figures are counted separately", () => {
  assert.deepEqual(measureDrive([volume("a"), volume("b")]), {
    totalBytes: 200, usedBytes: 80, availableBytes: 100, skippedCount: 0,
  });
  assert.equal(summary([volume("a"), volume("b")]).coverage, "complete");
});

test("a repeated stable identity is counted only once", () => {
  assert.equal(measureDrive([volume("a"), volume("a", { mountPoint: "/bind" })]).totalBytes, 100);
});

test("conflicting duplicate identities and impossible readings are excluded", () => {
  assert.equal(measureDrive([volume("a"), volume("a", { usedBytes: 41 })]).totalBytes, 0);
  assert.equal(measureDrive([volume("a", { availableBytes: 80 })]).skippedCount, 1);
});

test("unmounted and unmeasured capacity is never represented as free", () => {
  const s = summary([volume("a"), volume("b", { mountPoint: null, usedBytes: null, availableBytes: null })]);
  assert.equal(s.coverage, "partial");
  assert.equal(s.percent, 40);
  assert.equal(s.measuredCapacity, "100 B");
  assert.equal(s.free, "50 B");
  assert.equal(summary([volume("b", { mountPoint: null })]).percent, null);
});

test("physical capacity is not assumed fully measured by a heuristic", () => {
  assert.equal(summary([volume("a")], 105).coverage, "partial");
  assert.equal(summary([volume("a"), volume("b")], 150).percent, null);
});

test("root-only fallback is explicit and retains approximate measured usage", () => {
  const s = getStorageSummary(i18n, {
    storagePhysicalTotalBytes: null, storageDevices: [],
    storageTotalBytes: 100, storageAvailableBytes: 60,
  });
  assert.equal(s.drives[0].isRootFallback, true);
  assert.equal(s.drives[0].percent, 40);
  assert.ok(s.note);
});
