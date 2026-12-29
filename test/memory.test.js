import assert from "node:assert/strict";
import { test } from "node:test";
import { flip, isValidSave, isWon, LEVELS, newGame } from "../public/memory/logic.js";

test("every level has a valid deck of pairs", () => {
  for (const level of Object.keys(LEVELS)) assert.ok(isValidSave(newGame(level)));
});
test("matches, misses and wins", () => {
  let s = { level: "easy", deck: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], matched: [], open: [], moves: 0 };
  s = flip(flip(s, 0), 2);
  assert.deepEqual([s.open, s.moves], [[0, 2], 1]);
  s = flip(s, 0);
  assert.deepEqual(s.open, [0]);
  assert.equal(flip(s, 0), s);
  for (let i = 1; i < 12; i++) s = flip(s, i);
  assert.ok(isWon(s));
  assert.equal(s.moves, 7);
  assert.ok(isValidSave(s));
});
test("rejects damaged saves", () => {
  assert.ok(!isValidSave(null));
  assert.ok(!isValidSave({ ...newGame("easy"), deck: Array(12).fill(1) }));
  assert.ok(!isValidSave({ ...newGame("easy"), matched: [0] }));
});
