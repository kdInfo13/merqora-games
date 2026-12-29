import assert from "node:assert/strict";
import { test } from "node:test";
import { conflicts, generate, isSolved, isValidSave, LEVELS, setDigit, solve } from "../public/sudoku/logic.js";

for (const level of Object.keys(LEVELS))
  test(`${level} puzzles have one solution`, () => {
    for (let n = 0; n < 5; n++) {
      const puzzle = generate(level);
      const solutions = solve(puzzle, 2);
      assert.equal(solutions.length, 1);
      assert.ok(isSolved(solutions[0]));
      assert.ok(puzzle.filter(Boolean).length >= LEVELS[level]);
    }
  });
test("an open grid has several solutions", () => assert.equal(solve(Array(81).fill(0), 2).length, 2));
test("finds repeats in rows, columns and boxes", () => {
  const grid = Array(81).fill(0);
  grid[0] = grid[8] = grid[72] = 5;
  grid[40] = grid[50] = 3;
  assert.deepEqual([...conflicts(grid)].sort((a, b) => a - b), [0, 8, 40, 50, 72]);
});
test("a digit clears matching notes in its row, column and box only", () => {
  const next = setDigit({ cells: Array(81).fill(0), notes: Array(81).fill(1 << 4) }, 0, 4);
  assert.deepEqual([0, 1, 9, 10, 40].map((i) => next.notes[i]), [0, 0, 0, 0, 16]);
});
test("checks saves", () => {
  const puzzle = generate("easy");
  const save = { level: "easy", seconds: 3, puzzle, cells: puzzle, notes: Array(81).fill(0) };
  assert.ok(isValidSave(save));
  assert.ok(!isValidSave({ ...save, cells: Array(81).fill(0) }));
  assert.ok(!isValidSave({ ...save, puzzle: Array(81).fill(0) }));
  assert.ok(!isValidSave({ ...save, level: "toString" }));
});
