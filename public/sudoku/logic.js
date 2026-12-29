// Pure Sudoku rules. Grids are flat arrays of 81 numbers; 0 is empty.
import { isInt, shuffle } from "../js/random.js";

/** Number of starting digits for each level. */
export const LEVELS = { easy: 42, medium: 34, hard: 28 };

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
export const arePeers = (a, b) =>
  a !== b && (Math.floor(a / 9) === Math.floor(b / 9) || a % 9 === b % 9 || boxOf(a) === boxOf(b));
const PEERS = Array.from({ length: 81 }, (_, i) => [...Array(81).keys()].filter((j) => arePeers(i, j)));

/** Indexes of every digit that repeats in a row, column or box. */
export const conflicts = (grid) =>
  new Set(grid.flatMap((v, i) => (v && PEERS[i].some((j) => grid[j] === v) ? [i] : [])));

export const isSolved = (grid) => grid.every(Boolean) && conflicts(grid).size === 0;

/** Finds up to `limit` solutions, always filling the most restricted cell first. */
export function solve(grid, limit = 1, random = null) {
  const cells = [...grid];
  const found = [];
  if (conflicts(cells).size) return found;
  const search = () => {
    let target = -1;
    let options = null;
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue;
      const free = DIGITS.filter((d) => PEERS[i].every((j) => cells[j] !== d));
      if (!options || free.length < options.length) [target, options] = [i, free];
      if (free.length < 2) break;
    }
    if (target < 0) return found.push([...cells]);
    for (const d of random ? shuffle(options, random) : options) {
      cells[target] = d;
      search();
      if (found.length >= limit) return;
    }
    cells[target] = 0;
  };
  search();
  return found;
}

/** Makes a puzzle with exactly one solution. */
export function generate(level, random = Math.random) {
  const grid = solve(Array(81).fill(0), 1, random)[0];
  let givens = 81;
  for (const i of shuffle([...grid.keys()], random)) {
    if (givens <= LEVELS[level]) break;
    const digit = grid[i];
    grid[i] = 0;
    if (solve(grid, 2).length === 1) givens--;
    else grid[i] = digit;
  }
  return grid;
}

/** Writes a digit (0 clears) and removes that digit from notes it rules out. */
export function setDigit({ cells, notes }, index, digit) {
  return {
    cells: cells.map((v, i) => (i === index ? digit : v)),
    notes: notes.map((n, i) => (i === index ? 0 : digit && arePeers(i, index) ? n & ~(1 << digit) : n)),
  };
}

export const isValidSave = (s) =>
  Boolean(s) && Object.hasOwn(LEVELS, s.level) && isInt(s.seconds) &&
  Array.isArray(s.puzzle) && s.puzzle.length === 81 && s.puzzle.every((v) => isInt(v, 0, 9)) &&
  Array.isArray(s.cells) && s.cells.length === 81 &&
  s.cells.every((v, i) => isInt(v, 0, 9) && (!s.puzzle[i] || v === s.puzzle[i])) &&
  Array.isArray(s.notes) && s.notes.length === 81 && s.notes.every((v) => isInt(v, 0, 1022)) &&
  s.puzzle.filter(Boolean).length >= 17 && solve(s.puzzle, 2).length === 1;
