import { expect, test } from "vitest";
import { hasAdjacentWhiteKeys } from "./midi";

test("recognizes seven neighboring white keys in any order and across octaves", () => {
  expect(hasAdjacentWhiteKeys([71, 72, 76, 74, 69, 65, 67], 7)).toBe(true);
  expect(hasAdjacentWhiteKeys([60, 62, 64, 65, 67, 69, 71, 72, 61], 7)).toBe(true);
});

test("ignores wide chords, runs with a missing white key, and runs of chromatic keys", () => {
  expect(hasAdjacentWhiteKeys([36, 43, 48, 60, 64, 67, 71, 76], 7)).toBe(false);
  expect(hasAdjacentWhiteKeys([60, 62, 64, 65, 69, 71, 72], 7)).toBe(false);
  expect(hasAdjacentWhiteKeys([60, 61, 62, 63, 64, 65, 66], 7)).toBe(false);
  expect(hasAdjacentWhiteKeys([60, 62, 64, 65, 65, 67, 69], 7)).toBe(false);
});
