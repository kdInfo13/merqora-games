import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import {
  autoTarget, canFinish, canMove, draw, finishStep, isRed, isValidSave, isWon, move, newGame, rankOf, suitOf,
} from "./logic.js";

const GAME = "solitaire";
const $ = (id) => document.getElementById(id);
const table = $("table");
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
// U+FE0E asks for the plain text symbol instead of an emoji.
const SUITS = ["♠\uFE0E", "♥\uFE0E", "♣\uFE0E", "♦\uFE0E"];
const RANK_NAMES = ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Queen", "King"];
const SUIT_NAMES = ["spades", "hearts", "clubs", "diamonds"];
const nameOf = (card) => `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`;

const saved = loadProgress(GAME);
let state = isValidSave(saved?.state) ? saved.state : newGame();
let wins = isInt(saved?.wins) ? saved.wins : 0;
let history = [];
let message = "";
let finishing = 0;
let drag = null;

const save = () => saveProgress(GAME, { state, wins });

function el(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function cardEl(card, from) {
  const button = el("button", `pc up${isRed(card) ? " red" : ""}`);
  button.type = "button";
  button.append(el("span", "corner", RANKS[rankOf(card)] + SUITS[suitOf(card)]), el("span", "suit", SUITS[suitOf(card)]));
  button.setAttribute("aria-label", nameOf(card));
  button.dataset.card = card;
  button.from = from;
  return button;
}

function pileEl(to, className, ...children) {
  const pile = el("div", `pile ${className}`);
  pile.to = to;
  pile.append(...children);
  return pile;
}

function render() {
  const focused = table.contains(document.activeElement) ? document.activeElement.dataset.card : undefined;
  const stock = el("button", state.stock.length ? "pc back" : "pile hint plain", state.stock.length || !state.waste.length ? "" : "↻");
  stock.type = "button";
  stock.dataset.card = "stock";
  stock.disabled = !state.stock.length && !state.waste.length;
  stock.setAttribute("aria-label", state.stock.length ? `Draw a card, ${state.stock.length} left` : "Turn the deck over");

  const waste = state.waste.length ? cardEl(state.waste.at(-1), { pile: "waste" }) : el("div", "pile");
  const foundations = state.foundations.map((pile, column) => {
    const to = { pile: "foundation", column };
    return pile.length ? pileEl(to, "", cardEl(pile.at(-1), to)) : pileEl(to, "hint", SUITS[column]);
  });
  const columns = state.tableau.map(({ down, up }, column) =>
    pileEl({ pile: "tableau", column }, `column${up.length ? "" : " vacant"}`,
      ...down.map(() => el("div", "pc back")),
      ...up.map((card, index) => cardEl(card, { pile: "tableau", column, index }))));
  table.replaceChildren(stock, waste, el("div", ""), ...foundations, ...columns);
  if (focused !== undefined) table.querySelector(`[data-card="${focused}"]`)?.focus({ preventScroll: true });

  const won = isWon(state);
  $("moves").textContent = state.moves;
  $("wins").textContent = wins;
  $("undo").disabled = !history.length || won || Boolean(finishing);
  $("finish").hidden = !canFinish(state) || Boolean(finishing);
  $("status").textContent = won
    ? `You won in ${state.moves} moves!`
    : message || "Build each suit from ace to king.";
}

function apply(next) {
  if (!next) return false;
  if (!finishing) history.push(state);
  state = next;
  message = "";
  if (isWon(state)) {
    wins++;
    history = [];
    stopFinishing();
  }
  save();
  render();
  return true;
}

function stopFinishing() {
  clearInterval(finishing);
  finishing = 0;
}

function tap(button) {
  if (finishing) return;
  if (button.dataset.card === "stock") return apply(draw(state));
  const to = autoTarget(state, button.from);
  if (to) apply(move(state, button.from, to));
  else {
    message = `No move for the ${nameOf(Number(button.dataset.card))}.`;
    render();
  }
}

// Taps are read from pointer events, because browsers can skip the click when a
// tap comes right after a drag. Clicks with detail 0 come from the keyboard.
table.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button && event.detail === 0) tap(button);
});

table.addEventListener("pointerdown", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled || drag || finishing || event.button) return;
  drag = { button, pointer: event.pointerId, x: event.clientX, y: event.clientY, float: null };
});

function moveDrag(event) {
  if (!drag.float) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    if (!drag.button.from) return; // The deck can be tapped but not dragged.
    table.setPointerCapture(event.pointerId);
    const box = drag.button.getBoundingClientRect();
    drag.group = [drag.button];
    while (drag.button.from.pile === "tableau" && drag.group.at(-1).nextElementSibling)
      drag.group.push(drag.group.at(-1).nextElementSibling);
    drag.float = el("div", "floating column");
    drag.float.append(...drag.group.map((card) => card.cloneNode(true)));
    drag.float.style.width = `${box.width}px`;
    drag.float.style.left = `${box.left}px`;
    drag.float.style.top = `${box.top}px`;
    document.body.append(drag.float);
    drag.group.forEach((card) => card.classList.add("lifted"));
  }
  drag.float.style.transform = `translate(${event.clientX - drag.x}px, ${event.clientY - drag.y}px)`;
}

/** The legal pile that the dragged card covers most. */
function dropTarget(from) {
  const card = drag.float.firstElementChild.getBoundingClientRect();
  let found = null;
  let most = 0;
  for (const pile of table.querySelectorAll(".pile")) {
    if (!pile.to || !canMove(state, from, pile.to)) continue;
    const box = pile.getBoundingClientRect();
    const area = Math.max(0, Math.min(card.right, box.right) - Math.max(card.left, box.left)) *
      Math.max(0, Math.min(card.bottom, box.bottom) - Math.max(card.top, box.top));
    if (area > most) [found, most] = [pile.to, area];
  }
  return found;
}

function endDrag(cancelled) {
  const { button, float } = drag;
  const to = float && !cancelled ? dropTarget(button.from) : null;
  drag = null;
  if (!float) {
    if (!cancelled) tap(button);
    return;
  }
  float.remove();
  if (!to || !apply(move(state, button.from, to))) render();
}

addEventListener("pointermove", (event) => drag?.pointer === event.pointerId && moveDrag(event));
addEventListener("pointerup", (event) => drag?.pointer === event.pointerId && endDrag(false));
addEventListener("pointercancel", (event) => drag?.pointer === event.pointerId && endDrag(true));

$("undo").addEventListener("click", () => {
  if (!history.length || finishing) return;
  state = history.pop();
  message = "";
  save();
  render();
});
$("finish").addEventListener("click", () => {
  finishing = setInterval(() => apply(finishStep(state)), 60);
  render();
});
$("new-game").addEventListener("click", () => {
  if (state.moves && !isWon(state) && !confirm("Start a new game? Your current one will be lost.")) return;
  stopFinishing();
  state = newGame();
  history = [];
  message = "";
  save();
  render();
});

save();
render();
