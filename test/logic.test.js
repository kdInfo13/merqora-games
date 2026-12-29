import assert from "node:assert/strict";
import { test } from "node:test";
import { addTile, isGameOver, isValidSave, move, newBoard } from "../public/2048/logic.js";

const row = (...r) => [...r, ...Array(12).fill(0)];

test("each tile merges once per move", () => {
  assert.deepEqual(move(row(2, 2, 2, 2), "left"), { board: row(4, 4, 0, 0), gained: 8, moved: true });
  assert.deepEqual(move(row(2, 2, 4, 0), "left").board, row(4, 4, 0, 0));
});
test("merges start from the edge tiles move towards", () => {
  assert.deepEqual(move(row(2, 2, 2, 0), "right").board, row(0, 0, 2, 4));
});
test("moves vertically", () => {
  const b = Array(16).fill(0);
  b[1] = b[13] = 2;
  assert.equal(move(b, "up").board[1], 4);
  assert.equal(move(b, "down").board[13], 4);
});
test("reports a move that changes nothing", () => assert.equal(move(row(2, 4, 0, 0), "left").moved, false));
test("new boards have two tiles", () => assert.equal(newBoard().filter(Boolean).length, 2));
test("a full board gets no tile", () => assert.equal(addTile(Array(16).fill(2)).index, -1));
test("detects game over", () => {
  const stuck = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  assert.equal(isGameOver(stuck), true);
  assert.equal(isGameOver([2, 2, ...stuck.slice(2)]), false);
});
test("rejects damaged saves", () => {
  assert.equal(isValidSave(null), false);
  assert.equal(isValidSave({ board: Array(16).fill(3), score: 0, best: 0 }), false);
  assert.equal(isValidSave({ board: newBoard(), score: 0, best: 0 }), true);
});
