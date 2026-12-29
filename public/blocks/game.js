import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import { cellsAt, findSpot, fits, isGameOver, isValidSave, newGame, place, SHAPES, SIZE } from "./logic.js";

const GAME = "blocks";
const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const cells = Array.from({ length: SIZE * SIZE }, () => {
  const cell = document.createElement("div");
  boardEl.append(cell);
  return cell;
});

const saved = loadProgress(GAME);
let state = isValidSave(saved?.state) ? saved.state : newGame();
let best = isInt(saved?.best) ? saved.best : 0;
let chosen = null; // { slot, row, col }: the piece being placed and where it would go.
let drag = null;

const save = () => saveProgress(GAME, { state, best });
const clamp = (v, max) => Math.max(0, Math.min(max, v));

function pieceEl(id, size) {
  const shape = SHAPES[id];
  const el = document.createElement("span");
  el.className = `piece c${shape.color}`;
  el.style.gridTemplateColumns = `repeat(${shape.width}, ${size}px)`;
  el.style.setProperty("--size", `${size}px`);
  for (const [r, c] of shape.cells) {
    const block = document.createElement("i");
    block.style.gridArea = `${r + 1} / ${c + 1}`;
    el.append(block);
  }
  return el;
}

function renderBoard(cleared = []) {
  cells.forEach((cell, i) => {
    const color = state.board[i];
    cell.className = color ? `fill c${color}` : cleared.includes(i) ? "cleared" : "";
  });
  if (!chosen) return;
  const id = state.tray[chosen.slot];
  const ok = fits(state.board, id, chosen.row, chosen.col);
  // While dragging, only show places where the piece can go.
  if (!ok && drag) return;
  for (const i of cellsAt(id, chosen.row, chosen.col)) cells[i].className = ok ? `ghost c${SHAPES[id].color}` : "blocked";
}

function renderTray() {
  $("tray").replaceChildren(...state.tray.map((id, slot) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "plain";
    button.dataset.slot = slot;
    button.disabled = id === null || !findSpot(state.board, id);
    button.setAttribute("aria-pressed", chosen?.slot === slot);
    button.setAttribute("aria-label", id === null
      ? `Piece ${slot + 1}, used`
      : `Piece ${slot + 1}, ${SHAPES[id].cells.length} squares, ${SHAPES[id].width} wide, ${SHAPES[id].height} high`);
    if (id !== null) button.append(pieceEl(id, 18));
    return button;
  }));
}

function render(cleared) {
  renderBoard(cleared);
  renderTray();
  $("score").textContent = state.score;
  $("best").textContent = best;
  $("status").textContent = isGameOver(state)
    ? `No piece fits. You scored ${state.score}.`
    : chosen
      ? "Now tap a square to place the piece."
      : "Fill a row or column to clear it.";
}

function drop({ slot, row, col }) {
  const result = place(state, slot, row, col);
  if (!result) return false;
  state = result.state;
  best = Math.max(best, state.score);
  chosen = null;
  save();
  render(result.cleared);
  return true;
}

function choose(slot) {
  chosen = chosen?.slot === slot ? null : { slot, ...findSpot(state.board, state.tray[slot]) };
  render();
  if (chosen) boardEl.focus({ preventScroll: true });
}

boardEl.addEventListener("click", (event) => {
  const index = cells.indexOf(event.target);
  if (!chosen || index < 0) return;
  const { width, height } = SHAPES[state.tray[chosen.slot]];
  chosen.row = clamp(Math.floor(index / SIZE) - Math.floor((height - 1) / 2), SIZE - height);
  chosen.col = clamp((index % SIZE) - Math.floor((width - 1) / 2), SIZE - width);
  if (!drop(chosen)) {
    renderBoard();
    $("status").textContent = "It doesn't fit there. Try another square.";
  }
});

const ARROWS = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
boardEl.addEventListener("keydown", (event) => {
  if (!chosen) return;
  const arrow = ARROWS[event.key];
  if (!arrow && !["Enter", " ", "Escape"].includes(event.key)) return;
  event.preventDefault();
  if (arrow) {
    const { width, height } = SHAPES[state.tray[chosen.slot]];
    chosen.row = clamp(chosen.row + arrow[0], SIZE - height);
    chosen.col = clamp(chosen.col + arrow[1], SIZE - width);
    renderBoard();
    const ok = fits(state.board, state.tray[chosen.slot], chosen.row, chosen.col);
    $("status").textContent = `Row ${chosen.row + 1}, column ${chosen.col + 1}${ok ? "" : ", doesn't fit"}.`;
  } else if (event.key === "Escape") {
    chosen = null;
    render();
  } else if (drop(chosen)) {
    $("tray").querySelector("button:enabled")?.focus({ preventScroll: true });
  }
});

// Taps are read from pointer events, because browsers can skip the click when a
// tap comes right after a drag. Clicks with detail 0 come from the keyboard.
$("tray").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button && event.detail === 0) choose(Number(button.dataset.slot));
});

$("tray").addEventListener("pointerdown", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled || drag || event.button) return;
  drag = { slot: Number(button.dataset.slot), button, pointer: event.pointerId, x: event.clientX, y: event.clientY, el: null };
});

function moveDrag(event) {
  const id = state.tray[drag.slot];
  if (!drag.el) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    $("tray").setPointerCapture(event.pointerId);
    drag.button.classList.add("dragging");
    drag.el = pieceEl(id, cells[0].offsetWidth);
    drag.el.classList.add("floating");
    document.body.append(drag.el);
  }
  const box = drag.el.getBoundingClientRect();
  const left = event.clientX - box.width / 2;
  // Lift the piece above a finger so it stays visible.
  const top = event.pointerType === "touch" ? event.clientY - box.height - 40 : event.clientY - box.height / 2;
  drag.el.style.left = `${left}px`;
  drag.el.style.top = `${top}px`;
  const origin = cells[0].getBoundingClientRect();
  const pitch = cells[1].getBoundingClientRect().left - origin.left;
  chosen = { slot: drag.slot, row: Math.round((top - origin.top) / pitch), col: Math.round((left - origin.left) / pitch) };
  if (!fits(state.board, id, chosen.row, chosen.col)) chosen = null;
  renderBoard();
}

function endDrag(cancelled) {
  const { el, slot } = drag;
  drag = null;
  if (!el) {
    if (!cancelled) choose(slot);
    return;
  }
  el.remove();
  const target = chosen;
  chosen = null;
  if (cancelled || !target || !drop(target)) render();
}

addEventListener("pointermove", (event) => drag?.pointer === event.pointerId && moveDrag(event));
addEventListener("pointerup", (event) => drag?.pointer === event.pointerId && endDrag(false));
addEventListener("pointercancel", (event) => drag?.pointer === event.pointerId && endDrag(true));

$("new-game").addEventListener("click", () => {
  if (state.score && !isGameOver(state) && !confirm("Start a new game? Your current one will be lost.")) return;
  state = newGame();
  chosen = null;
  save();
  render();
});

save();
render();
