import assert from "node:assert/strict";
import { test } from "node:test";
import { createTranslator } from "../i18n/translator.utils.ts";
import { confirmProfile, holdMessage, HOLD_BANNER_GUIDANCE } from "./write-preflight.utils.ts";

test("only a coherent clear status permits writes", () => {
  assert.equal(holdMessage({ holdStatus: "clear", mutationHold: false }), null);
  for (const runtime of [{}, { mutationHold: false }, { holdStatus: "unknown" },
    { holdStatus: "clear", mutationHold: true }, { holdStatus: "bad" }]) {
    assert.match(holdMessage(runtime), /unknown/);
  }
  assert.match(holdMessage({ holdStatus: "held" }), /held/);
});

test("unknown status is described without claiming or excluding a write, and stays locked", () => {
  const unknown = holdMessage({ holdStatus: "unknown", mutationHold: false });
  assert.notEqual(unknown, null);
  assert.match(unknown, /earlier operation/);
  assert.doesNotMatch(unknown, /No request was sent/);
  assert.match(HOLD_BANNER_GUIDANCE, /unknown/);
  assert.match(HOLD_BANNER_GUIDANCE, /earlier operation/);
  assert.match(HOLD_BANNER_GUIDANCE, /does not show that a write happened/);
  assert.doesNotMatch(HOLD_BANNER_GUIDANCE, /No request was sent/);
  assert.notEqual(holdMessage({ holdStatus: "held" }), null);
});

test("profile consent discloses the fan effect and cancellation returns no choice", () => {
  assert.equal(confirmProfile("quiet", () => false), null);
  assert.equal(confirmProfile("low-power", (message) => {
    assert.match(message, /Apply Eco/);
    assert.match(message, /Auto fans before/);
    assert.match(message, /independently/);
    return true;
  }), "low-power");
});

test("profile consent uses the selected locale and returns the original ID", () => {
  assert.equal(confirmProfile("low-power", (message) => {
    assert.match(message, /Econômico/);
    return true;
  }, createTranslator("pt-BR")), "low-power");
});
