import assert from "node:assert/strict";
import { test } from "node:test";
import { findSpot, fits, isGameOver, isValidSave, newGame, place } from "../public/blocks/logic.js";

const empty = () => Array(64).fill(0);

test("pieces stay on the board and off other pieces", () => {
  assert.ok(fits(empty(), 1, 0, 6));
  assert.ok(!fits(empty(), 1, 0, 7));
  assert.ok(!fits(empty(), 0, -1, 0));
  assert.equal(place({ board: empty().fill(1, 0, 1), tray: [0, 0, 0], score: 0 }, 0, 0, 0), null);
});
test("clears a row and a column together", () => {
  const board = empty();
  for (let i = 1; i < 8; i++) board[i] = board[i * 8] = 1;
  const { state, cleared } = place({ board, tray: [0, 1, 1], score: 0 }, 0, 0, 0);
  assert.equal(cleared.length, 15);
  assert.ok(state.board.every((v) => v === 0));
  assert.equal(state.score, 31);
  assert.deepEqual(state.tray, [null, 1, 1]);
});
test("deals again after the third piece, and one always fits", () => {
  // Checkerboard: only the single square fits.
  const board = empty().map((_, i) => ((i + Math.floor(i / 8)) % 2 ? 1 : 0));
  for (let n = 0; n < 50; n++) {
    const { state } = place({ board, tray: [0, null, null], score: 0 }, 0, 0, 0);
    assert.ok(!isGameOver(state));
  }
  assert.ok(isGameOver({ board, tray: [1, null, 9] }));
});
test("random full games stay valid until the end", () => {
  for (let n = 0; n < 20; n++) {
    let s = newGame();
    for (let turn = 0; turn < 500 && !isGameOver(s); turn++) {
      const slot = s.tray.findIndex((id) => id !== null && findSpot(s.board, id));
      const spot = findSpot(s.board, s.tray[slot]);
      s = place(s, slot, spot.row, spot.col).state;
      assert.ok(isValidSave(s));
    }
  }
});
