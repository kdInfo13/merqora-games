// Pure Block Puzzle rules. The board is a flat array of 64; 0 is empty, 1-6 is a colour.
import { isInt, pick } from "../js/random.js";

export const SIZE = 8;

const shape = (color, ...rows) => ({
  color,
  height: rows.length,
  width: rows[0].length,
  cells: rows.flatMap((row, r) => [...row].flatMap((v, c) => (v === "1" ? [[r, c]] : []))),
});

// Saved games store positions in this list, so only ever add to the end.
export const SHAPES = [
  shape(1, "1"),
  shape(2, "11"), shape(2, "1", "1"),
  shape(3, "111"), shape(3, "1", "1", "1"),
  shape(4, "1111"), shape(4, "1", "1", "1", "1"),
  shape(5, "11111"), shape(5, "1", "1", "1", "1", "1"),
  shape(6, "11", "11"), shape(1, "111", "111", "111"),
  shape(2, "10", "11"), shape(2, "01", "11"), shape(2, "11", "10"), shape(2, "11", "01"),
  shape(3, "100", "111"), shape(3, "111", "001"), shape(3, "11", "10", "10"), shape(3, "01", "01", "11"),
  shape(4, "001", "111"), shape(4, "111", "100"), shape(4, "10", "10", "11"), shape(4, "11", "01", "01"),
  shape(5, "111", "010"), shape(5, "010", "111"), shape(5, "10", "11", "10"), shape(5, "01", "11", "01"),
  shape(6, "110", "011"), shape(6, "011", "110"), shape(6, "10", "11", "01"), shape(6, "01", "11", "10"),
];
const ALL = [...SHAPES.keys()];

export const cellsAt = (id, row, col) => SHAPES[id].cells.map(([r, c]) => (row + r) * SIZE + col + c);

export const fits = (board, id, row, col) =>
  row >= 0 && col >= 0 && row + SHAPES[id].height <= SIZE && col + SHAPES[id].width <= SIZE &&
  cellsAt(id, row, col).every((i) => !board[i]);

/** First position where a piece fits, or null. */
export function findSpot(board, id) {
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) if (fits(board, id, row, col)) return { row, col };
  return null;
}

/** Deals three pieces. At least one always fits. */
function deal(board, random) {
  const tray = [0, 1, 2].map(() => pick(ALL, random));
  if (tray.some((id) => findSpot(board, id))) return tray;
  return [pick(ALL.filter((id) => findSpot(board, id)), random), tray[1], tray[2]];
}

export function newGame(random = Math.random) {
  const board = Array(SIZE * SIZE).fill(0);
  return { board, tray: deal(board, random), score: 0 };
}

function fullLines(board) {
  const n = [...Array(SIZE).keys()];
  return n
    .flatMap((a) => [n.map((b) => a * SIZE + b), n.map((b) => b * SIZE + a)])
    .filter((line) => line.every((i) => board[i]));
}

/** Places a tray piece and clears full rows and columns. Returns null if it doesn't fit. */
export function place(state, slot, row, col, random = Math.random) {
  const id = state.tray[slot];
  if (id === null || id === undefined || !fits(state.board, id, row, col)) return null;
  const board = [...state.board];
  cellsAt(id, row, col).forEach((i) => (board[i] = SHAPES[id].color));
  const lines = fullLines(board);
  const cleared = [...new Set(lines.flat())];
  cleared.forEach((i) => (board[i] = 0));
  const left = state.tray.map((v, i) => (i === slot ? null : v));
  return {
    state: {
      board,
      tray: left.every((v) => v === null) ? deal(board, random) : left,
      // Clearing several lines at once is worth more: 10, 30, 60...
      score: state.score + SHAPES[id].cells.length + 5 * lines.length * (lines.length + 1),
    },
    cleared,
  };
}

export const isGameOver = ({ board, tray }) => tray.every((id) => id === null || !findSpot(board, id));

export const isValidSave = (s) =>
  Boolean(s) && isInt(s.score) &&
  Array.isArray(s.board) && s.board.length === SIZE * SIZE && s.board.every((v) => isInt(v, 0, 6)) &&
  !fullLines(s.board).length &&
  Array.isArray(s.tray) && s.tray.length === 3 && s.tray.some((v) => v !== null) &&
  s.tray.every((v) => v === null || isInt(v, 0, SHAPES.length - 1));
