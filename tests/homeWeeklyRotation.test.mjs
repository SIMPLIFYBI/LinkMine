import assert from "node:assert/strict";
import test from "node:test";
import { homeWeek, selectWeeklyItems } from "../lib/homeWeeklyRotation.mjs";

test("weeks change at Monday midnight UTC", () => {
  const monday = homeWeek(new Date("2026-12-14T00:00:00Z"));
  assert.equal(homeWeek(new Date("2026-12-20T23:59:59Z")), monday);
  assert.equal(homeWeek(new Date("2026-12-21T00:00:00Z")), monday + 1);
  assert.equal(homeWeek(new Date("2026-12-13T23:59:59Z")), monday - 1);
});

test("weekly selection is stable and cycles through the pool", () => {
  const items = ["a", "b", "c", "d", "e", "f", "g"];
  assert.deepEqual(selectWeeklyItems(items, 0), ["a", "b", "c"]);
  assert.deepEqual(selectWeeklyItems(items, 1), ["d", "e", "f"]);
  assert.deepEqual(selectWeeklyItems(items, 2), ["g", "a", "b"]);
  assert.deepEqual(selectWeeklyItems(items, 2), selectWeeklyItems(items, 2));
  assert.deepEqual(items, ["a", "b", "c", "d", "e", "f", "g"]);
});

test("small and empty pools do not duplicate entries", () => {
  assert.deepEqual(selectWeeklyItems([], 1), []);
  assert.deepEqual(selectWeeklyItems(["a"], 1), ["a"]);
  assert.deepEqual(selectWeeklyItems(["a", "b"], 1), ["b", "a"]);
  assert.deepEqual(selectWeeklyItems(["a", "b", "c"], 1), ["b", "c", "a"]);
});