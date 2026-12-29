import { loadProgress, saveProgress } from "../js/progress.js";
import { addTile, isGameOver, isValidSave, move, newBoard } from "./logic.js";

const GAME = "2048";
const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const cells = Array.from({ length: 16 }, () => {
  const cell = document.createElement("div");
  boardEl.append(cell);
  return cell;
});

const saved = loadProgress(GAME);
let state = isValidSave(saved) ? saved : { board: newBoard(), score: 0, best: 0, won: false };

function render(newIndex = -1) {
  state.board.forEach((value, i) => {
    cells[i].className = `tile t${Math.min(value, 4096)}${i === newIndex ? " pop" : ""}`;
    cells[i].textContent = value || "";
  });
  $("score").textContent = state.score;
  $("best").textContent = state.best;
  const over = isGameOver(state.board);
  $("status").textContent = over
    ? `Game over. You scored ${state.score}.`
    : state.won
      ? "You reached 2048! Keep going."
      : "Join matching tiles to reach 2048.";
  const rows = [0, 4, 8, 12].map((r) => state.board.slice(r, r + 4).map((v) => v || "empty").join(", "));
  boardEl.setAttribute("aria-label", `Board. ${rows.map((r, i) => `Row ${i + 1}: ${r}`).join(". ")}`);
}

function play(direction) {
  const result = move(state.board, direction);
  if (!result.moved) return;
  const { board, index } = addTile(result.board);
  const score = state.score + result.gained;
  state = { board, score, best: Math.max(state.best, score), won: state.won || board.some((v) => v >= 2048) };
  saveProgress(GAME, state);
  render(index);
}

const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
addEventListener("keydown", (event) => {
  const direction = KEYS[event.key];
  if (!direction || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  play(direction);
});

let start = null;
boardEl.addEventListener("pointerdown", (event) => {
  start = { x: event.clientX, y: event.clientY };
  boardEl.setPointerCapture(event.pointerId);
});
boardEl.addEventListener("pointercancel", () => (start = null));
boardEl.addEventListener("pointerup", (event) => {
  if (!start) return;
  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  start = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) play(dx > 0 ? "right" : "left");
  else play(dy > 0 ? "down" : "up");
});

$("new-game").addEventListener("click", () => {
  state = { board: newBoard(), score: 0, best: state.best, won: false };
  saveProgress(GAME, state);
  render();
});

saveProgress(GAME, state);
render();
