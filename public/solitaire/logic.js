// Pure Klondike rules, drawing one card. A card is 0-51: suit * 13 + rank (0 is the ace).
// Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds. The last card of a list is on top.
import { isInt, shuffle } from "../js/random.js";

export const suitOf = (card) => Math.floor(card / 13);
export const rankOf = (card) => card % 13;
export const isRed = (card) => suitOf(card) % 2 === 1;

export function newGame(random = Math.random) {
  const deck = shuffle([...Array(52).keys()], random);
  const tableau = Array.from({ length: 7 }, (_, i) => ({ down: deck.splice(0, i), up: deck.splice(0, 1) }));
  return { stock: deck, waste: [], foundations: [[], [], [], []], tableau, moves: 0 };
}

/** Turns over a stock card, or puts the waste back when the stock is empty. */
export function draw(state) {
  if (!state.stock.length && !state.waste.length) return null;
  return state.stock.length
    ? { ...state, stock: state.stock.slice(0, -1), waste: [...state.waste, state.stock.at(-1)], moves: state.moves + 1 }
    : { ...state, stock: [...state.waste].reverse(), waste: [], moves: state.moves + 1 };
}

/** Cards picked up from { pile: "waste" | "foundation" | "tableau", column, index }. */
export function cardsFrom(state, { pile, column, index }) {
  if (pile === "waste") return state.waste.slice(-1);
  if (pile === "foundation") return state.foundations[column].slice(-1);
  return state.tableau[column].up.slice(index);
}

export function canMove(state, from, to) {
  const cards = cardsFrom(state, from);
  if (!cards.length || (from.pile === to.pile && from.column === to.column)) return false;
  if (to.pile === "foundation")
    return cards.length === 1 && suitOf(cards[0]) === to.column &&
      rankOf(cards[0]) === state.foundations[to.column].length;
  const target = state.tableau[to.column];
  if (!target.up.length) return !target.down.length && rankOf(cards[0]) === 12;
  const top = target.up.at(-1);
  return isRed(top) !== isRed(cards[0]) && rankOf(top) === rankOf(cards[0]) + 1;
}

export function move(state, from, to) {
  if (!canMove(state, from, to)) return null;
  const cards = cardsFrom(state, from);
  const next = {
    ...state,
    foundations: [...state.foundations],
    tableau: [...state.tableau],
    moves: state.moves + 1,
  };
  if (from.pile === "waste") next.waste = state.waste.slice(0, -1);
  else if (from.pile === "foundation") next.foundations[from.column] = state.foundations[from.column].slice(0, -1);
  else {
    let { down, up } = state.tableau[from.column];
    up = up.slice(0, from.index);
    if (!up.length && down.length) [down, up] = [down.slice(0, -1), down.slice(-1)];
    next.tableau[from.column] = { down, up };
  }
  if (to.pile === "foundation") next.foundations[to.column] = [...next.foundations[to.column], ...cards];
  else next.tableau[to.column] = { ...next.tableau[to.column], up: [...next.tableau[to.column].up, ...cards] };
  return next;
}

/** Best place for a tapped card: foundation, then a column with cards, then an empty one. */
export function autoTarget(state, from) {
  const [card] = cardsFrom(state, from);
  if (card === undefined || from.pile === "foundation") return null;
  const home = { pile: "foundation", column: suitOf(card) };
  if (canMove(state, from, home)) return home;
  const columns = [0, 1, 2, 3, 4, 5, 6]
    .map((column) => ({ pile: "tableau", column }))
    .filter((to) => canMove(state, from, to));
  const withCards = columns.find((to) => state.tableau[to.column].up.length);
  // Moving a king from one empty column to another achieves nothing.
  const pointless = from.pile === "tableau" && from.index === 0 && !state.tableau[from.column].down.length;
  return withCards ?? (pointless ? null : columns[0]) ?? null;
}

export const isWon = (state) => state.foundations.every((pile) => pile.length === 13);

/** With every card face up, a one-card draw game can always be completed. */
export const canFinish = (state) => !isWon(state) && state.tableau.every((column) => !column.down.length);

/** One step of finishing the game: a card goes home, or the stock turns over. */
export function finishStep(state) {
  const sources = [
    ...state.tableau.map(({ up }, column) => ({ pile: "tableau", column, index: up.length - 1 })).filter((f) => f.index >= 0),
    { pile: "waste" },
  ];
  for (const from of sources) {
    const [card] = cardsFrom(state, from);
    const next = card === undefined ? null : move(state, from, { pile: "foundation", column: suitOf(card) });
    if (next) return next;
  }
  return draw(state);
}

const isCards = (list) => Array.isArray(list) && list.every((c) => isInt(c, 0, 51));

export function isValidSave(s) {
  if (!s || !isInt(s.moves) || !isCards(s.stock) || !isCards(s.waste)) return false;
  if (!Array.isArray(s.foundations) || s.foundations.length !== 4 || !s.foundations.every(isCards)) return false;
  if (!Array.isArray(s.tableau) || s.tableau.length !== 7) return false;
  if (!s.tableau.every((t) => t && isCards(t.down) && isCards(t.up) && (t.up.length || !t.down.length))) return false;
  const runs = s.tableau.every(({ up }) =>
    up.every((c, i) => !i || (rankOf(up[i - 1]) === rankOf(c) + 1 && isRed(up[i - 1]) !== isRed(c))));
  const homes = s.foundations.every((pile, suit) => pile.every((c, i) => c === suit * 13 + i));
  const all = [...s.stock, ...s.waste, ...s.foundations.flat(), ...s.tableau.flatMap((t) => [...t.down, ...t.up])];
  return runs && homes && all.length === 52 && new Set(all).size === 52;
}
