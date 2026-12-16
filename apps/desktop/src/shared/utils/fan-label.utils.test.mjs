import assert from "node:assert/strict";
import { test } from "node:test";
import { getFanDisplayLabel } from "./fan-label.utils.ts";

const model = "Predator PHN16-73";
const label = (device, id, reported) => getFanDisplayLabel(device, { id, label: reported });

test("verified PHN16-73 fan channels have CPU/GPU labels", () => {
  assert.equal(label(model, "hwmon10-fan1", "acer fan1"), "CPU Fan");
  assert.equal(label(model, "hwmon2-fan2", "acer fan2"), "GPU Fan");
});
test("unknown or different models retain reported labels", () => {
  for (const device of [null, "PHN16-72", "PHN16-730", "Unknown"]) {
    assert.equal(label(device, "hwmon10-fan1", "acer fan1"), "acer fan1");
  }
});
test("mismatched ids and other labels retain sensor identity", () => {
  assert.equal(label(model, "hwmon10-fan2", "acer fan1"), "acer fan1");
  assert.equal(label(model, "fan1", "acer fan1"), "acer fan1");
  assert.equal(label(model, "hwmon10-fan1", "Other fan"), "Other fan");
  assert.equal(label(model, "hwmon10-fan1", "__proto__"), "__proto__");
});
