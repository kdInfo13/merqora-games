import assert from "node:assert/strict";
import { test } from "node:test";
import { canTurn, isValidSave, newGame, SIZE, step } from "../public/snake/logic.js";

test("moves, eats and grows", () => {
  const s = { ...newGame(), food: 0 };
  const moved = step(s, "right");
  assert.equal(moved.snake.length, 3);
  const fed = step({ ...s, food: s.snake[0] + 1 }, "right");
  assert.deepEqual([fed.snake.length, fed.score, fed.snake.includes(fed.food)], [4, 1, false]);
  assert.ok(isValidSave(fed));
});
test("walls end the game, including side edges", () => {
  let s = { ...newGame(), food: 0 };
  for (let i = 0; i < SIZE; i++) s = s.over ? s : step(s, "right");
  assert.ok(s.over);
  assert.equal(s.snake[0] % SIZE, SIZE - 1);
});
test("may follow its tail but not hit its body", () => {
  const loop = [1, 0, SIZE, SIZE + 1];
  const s = { snake: loop, direction: "right", food: 100, score: 1, over: false };
  assert.equal(step(s, "down").over, false);
  assert.equal(step({ ...s, snake: [...loop, SIZE + 2] }, "down").over, true);
});
test("can't reverse", () => {
  assert.ok(!canTurn("left", "right"));
  assert.ok(canTurn("left", "up"));
});
test("rejects damaged saves", () => {
  assert.ok(!isValidSave({ ...newGame(), snake: [1, 2, 9] }));
  assert.ok(!isValidSave({ ...newGame(), direction: "x" }));
});
