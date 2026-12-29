import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import { flip, isValidSave, isWon, LEVELS, newGame } from "./logic.js";

const GAME = "memory";
const $ = (id) => document.getElementById(id);
const SYMBOLS = [
  ["🍎", "apple"], ["🚗", "car"], ["🐱", "cat"], ["⚽", "football"], ["🌻", "sunflower"], ["🎸", "guitar"],
  ["🐠", "fish"], ["🍕", "pizza"], ["🚀", "rocket"], ["🌈", "rainbow"], ["🦉", "owl"], ["🎁", "present"],
];

const saved = loadProgress(GAME);
let state = isValidSave(saved?.state) ? saved.state : newGame("easy");
const best = Object.fromEntries(
  Object.keys(LEVELS).map((level) => [level, isInt(saved?.best?.[level], 1) ? saved.best[level] : null]),
);
let timer = 0;
let buttons = [];

const save = () => saveProgress(GAME, { state, best });

function build() {
  buttons = state.deck.map((_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => turn(i));
    return button;
  });
  $("cards").replaceChildren(...buttons);
}

function render() {
  buttons.forEach((button, i) => {
    const [emoji, name] = SYMBOLS[state.deck[i]];
    const matched = state.matched.includes(i);
    const visible = matched || state.open.includes(i);
    button.className = `${visible ? "face" : ""}${matched ? " matched" : ""}`;
    button.textContent = visible ? emoji : "";
    button.setAttribute("aria-label", `Card ${i + 1}, ${visible ? name : "hidden"}${matched ? ", matched" : ""}`);
  });
  $("moves").textContent = state.moves;
  $("best").textContent = best[state.level] ?? "-";
  $("level").value = state.level;
  $("status").textContent = isWon(state)
    ? `You found every pair in ${state.moves} moves!`
    : `${state.matched.length / 2} of ${LEVELS[state.level]} pairs found.`;
}

function closeLater() {
  clearTimeout(timer);
  if (state.open.length < 2) return;
  timer = setTimeout(() => {
    state = { ...state, open: [] };
    save();
    render();
  }, 900);
}

function turn(index) {
  const next = flip(state, index);
  if (next === state) return;
  state = next;
  if (isWon(state)) best[state.level] = Math.min(best[state.level] ?? Infinity, state.moves);
  save();
  render();
  closeLater();
}

function start() {
  clearTimeout(timer);
  state = newGame($("level").value);
  save();
  build();
  render();
}

$("new-game").addEventListener("click", start);
$("level").addEventListener("change", start);
build();
save();
render();
closeLater();
