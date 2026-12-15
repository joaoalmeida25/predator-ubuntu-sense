import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeLanguage, resolveLocale } from "./locale.utils.ts";
import { createTranslator, DICTIONARIES } from "./translator.utils.ts";

test("dictionaries have matching keys and interpolation parameters", () => {
  const entries = Object.entries(DICTIONARIES["en-US"]);
  const tokens = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

  for (const dictionary of Object.values(DICTIONARIES)) {
    assert.equal(Object.keys(dictionary).length, entries.length);
    for (const [key, original] of entries) {
      assert.ok(dictionary[key]?.trim(), key);
      assert.deepEqual(tokens(dictionary[key]), tokens(original), key);
    }
  }
});

test("legacy settings follow system locales and explicit choices take priority", () => {
  assert.equal(resolveLocale(normalizeLanguage(undefined), ["fr-CA", "pt-PT"]), "pt-BR");
  assert.equal(resolveLocale(normalizeLanguage(null), ["es-MX"]), "es-ES");
  assert.equal(resolveLocale(normalizeLanguage("en-US"), ["es-MX"]), "en-US");
  assert.equal(resolveLocale("system", ["fr-CA"]), "en-US");
  assert.equal(createTranslator("pt-BR").number(1.5), "1,5");
});
