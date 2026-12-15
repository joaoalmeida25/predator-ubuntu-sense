import assert from "node:assert/strict";
import { test } from "node:test";

import { createCoalescedReader } from "./coalesced-reader.utils.ts";
import { deferred, settle } from "./test-support.mjs";

const setup = () => {
  const loads = [];
  const published = [];
  const reader = createCoalescedReader(
    () => {
      const load = deferred();
      loads.push(load);

      return load.promise;
    },
    (outcome) => published.push(outcome.isSuccess ? outcome.data : "error"),
  );

  return { loads, published, reader };
};

test("concurrent reads share one request", async () => {
  const { loads, published, reader } = setup();
  const first = reader.read();
  const second = reader.read();

  assert.equal(loads.length, 1);
  loads[0].resolve("a");
  await Promise.all([first, second]);
  assert.deepEqual(published, ["a"]);
});

test("a fresh read discards the older response and never overlaps", async () => {
  const { loads, published, reader } = setup();
  let isFreshDone = false;
  void reader.read();
  const first = reader.readFresh().then(() => {
    isFreshDone = true;
  });
  const second = reader.readFresh();

  assert.equal(loads.length, 1);
  loads[0].resolve("before write");
  await settle();
  assert.deepEqual(published, []);
  assert.equal(loads.length, 2);
  assert.equal(isFreshDone, false);

  loads[1].resolve("after write");
  await Promise.all([first, second]);
  assert.deepEqual(published, ["after write"]);
});

test("a superseded caller resolves only after the latest publish", async () => {
  const { loads, published, reader } = setup();
  void reader.read();
  let seen = null;
  const first = reader.readFresh().then(() => {
    seen = [...published];
  });
  loads[0].resolve("one");
  await settle();
  void reader.readFresh();
  loads[1].resolve("two");
  await settle();
  assert.equal(seen, null);

  loads[2].resolve("three");
  await first;
  assert.deepEqual(seen, ["three"]);
});

test("a failed read is published and the next one starts cleanly", async () => {
  const { loads, published, reader } = setup();
  const first = reader.read();
  loads[0].reject(new Error("offline"));
  await first;
  const second = reader.read();
  loads[1].resolve("back");
  await second;

  assert.deepEqual(published, ["error", "back"]);
});
