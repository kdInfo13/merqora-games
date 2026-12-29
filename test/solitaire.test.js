import assert from "node:assert/strict";
import { test } from "node:test";
import { autoTarget, canFinish, canMove, draw, finishStep, isValidSave, isWon, move, newGame } from "../public/solitaire/logic.js";

const blank = () => ({
  stock: [], waste: [], foundations: [[], [], [], []], moves: 0,
  tableau: Array.from({ length: 7 }, () => ({ down: [], up: [] })),
});
const column = (n) => ({ pile: "tableau", column: n });

test("deals 28 cards to the columns and 24 to the stock", () => {
  const s = newGame();
  assert.ok(isValidSave(s));
  assert.equal(s.stock.length, 24);
  assert.deepEqual(s.tableau.map((t) => t.down.length + t.up.length), [1, 2, 3, 4, 5, 6, 7]);
});
test("the stock goes round in the same order", () => {
  const start = newGame();
  let s = start;
  for (let i = 0; i < 25; i++) s = draw(s);
  assert.deepEqual(s.stock, start.stock);
  assert.equal(draw(blank()), null);
});
test("columns alternate colours and only kings start one", () => {
  const s = blank();
  s.tableau[0].up = [6]; // 7 of spades
  s.tableau[1].up = [13 + 5]; // 6 of hearts
  s.tableau[2].up = [26 + 5]; // 6 of clubs
  s.tableau[3] = { down: [40], up: [12, 13 + 11] }; // king, queen
  assert.ok(canMove(s, { ...column(1), index: 0 }, column(0)));
  assert.ok(!canMove(s, { ...column(2), index: 0 }, column(0)));
  assert.ok(!canMove(s, { ...column(1), index: 0 }, column(5)));
  const next = move(s, { ...column(3), index: 0 }, column(5));
  assert.deepEqual(next.tableau[5].up, [12, 24]);
  assert.deepEqual(next.tableau[3], { down: [], up: [40] });
  assert.equal(autoTarget(next, { ...column(5), index: 0 }), null);
});
test("foundations build up by suit", () => {
  const s = { ...blank(), waste: [14, 13] };
  const next = move(s, { pile: "waste" }, { pile: "foundation", column: 1 });
  assert.deepEqual(next.foundations[1], [13]);
  assert.ok(!canMove(s, { pile: "waste" }, { pile: "foundation", column: 0 }));
  assert.deepEqual(autoTarget(next, { pile: "waste" }), { pile: "foundation", column: 1 });
});
test("random play keeps all 52 cards, and finishing always wins", () => {
  let finished = 0;
  for (let n = 0; n < 300; n++) {
    let s = newGame();
    for (let turn = 0; turn < 300 && !canFinish(s) && !isWon(s); turn++) {
      const moves = [
        { pile: "waste" },
        ...s.tableau.flatMap(({ down, up }, c) => up.length ? [{ ...column(c), index: 0, down: down.length }, { ...column(c), index: up.length - 1 }] : []),
      ].map((from) => [from, autoTarget(s, from)]).filter(([from, to]) => to && (to.pile === "foundation" || from.pile === "waste" || from.index === 0));
      s = moves.length ? move(s, ...moves[0]) : draw(s) ?? s;
    }
    assert.ok(isValidSave(s));
    if (!canFinish(s)) continue;
    finished++;
    for (let i = 0; i < 2000 && !isWon(s); i++) s = finishStep(s);
    assert.ok(isWon(s));
  }
  assert.ok(finished > 0);
});
