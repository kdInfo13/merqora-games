// Pure Memory Match rules. A deck is a list of symbol numbers, each used twice.
import { isInt, shuffle } from "../js/random.js";

/** Number of pairs for each level. */
export const LEVELS = { easy: 6, medium: 8, hard: 12 };

export function newGame(level, random = Math.random) {
  const symbols = shuffle([...Array(12).keys()], random).slice(0, LEVELS[level]);
  return { level, deck: shuffle([...symbols, ...symbols], random), matched: [], open: [], moves: 0 };
}

/** Turns a card over. Two open cards that don't match close on the next flip. */
export function flip(state, index) {
  const open = state.open.length === 2 ? [] : state.open;
  if (state.matched.includes(index) || open.includes(index)) return state;
  if (!open.length) return { ...state, open: [index] };
  const moves = state.moves + 1;
  return state.deck[open[0]] === state.deck[index]
    ? { ...state, moves, open: [], matched: [...state.matched, open[0], index] }
    : { ...state, moves, open: [open[0], index] };
}

export const isWon = (state) => state.matched.length === state.deck.length;

export function isValidSave(s) {
  if (!s || !Object.hasOwn(LEVELS, s.level) || !isInt(s.moves)) return false;
  const size = LEVELS[s.level] * 2;
  const isIndexes = (list) =>
    Array.isArray(list) && list.every((i) => isInt(i, 0, size - 1)) && new Set(list).size === list.length;
  return Array.isArray(s.deck) && s.deck.length === size &&
    s.deck.every((v) => isInt(v, 0, 11) && s.deck.filter((x) => x === v).length === 2) &&
    isIndexes(s.matched) && isIndexes(s.open) && s.open.length <= 2 &&
    s.matched.every((i) => s.matched.some((j) => j !== i && s.deck[j] === s.deck[i])) &&
    s.open.every((i) => !s.matched.includes(i));
}
