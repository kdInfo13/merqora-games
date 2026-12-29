import { loadProgress, saveProgress } from "../js/progress.js";
import { arePeers, conflicts, generate, isSolved, isValidSave, setDigit } from "./logic.js";

const GAME = "sudoku";
const $ = (id) => document.getElementById(id);
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function newGame(level) {
  const puzzle = generate(level);
  return { level, seconds: 0, puzzle, cells: puzzle, notes: Array(81).fill(0) };
}

const saved = loadProgress(GAME);
let state = isValidSave(saved) ? saved : newGame("easy");
let selected = Math.max(0, state.cells.indexOf(0));
let history = [];
let notesOn = false;

const buttons = Array.from({ length: 81 }, (_, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.addEventListener("click", () => select(i));
  $("grid").append(button);
  return button;
});
for (const digit of DIGITS) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = digit;
  button.addEventListener("click", () => enter(digit));
  $("pad").append(button);
}

const save = () => saveProgress(GAME, state);
const marksOf = (note) => DIGITS.filter((d) => note & (1 << d));

function renderTime() {
  $("time").textContent = `${Math.floor(state.seconds / 60)}:${String(state.seconds % 60).padStart(2, "0")}`;
}

function render() {
  const bad = conflicts(state.cells);
  const digit = state.cells[selected];
  const solved = isSolved(state.cells);
  buttons.forEach((button, i) => {
    const value = state.cells[i];
    const marks = value ? [] : marksOf(state.notes[i]);
    button.className = [
      state.puzzle[i] && "given",
      arePeers(i, selected) && "peer",
      digit && value === digit && "same",
      i === selected && "selected",
      bad.has(i) && "bad",
    ].filter(Boolean).join(" ");
    button.tabIndex = i === selected ? 0 : -1;
    button.replaceChildren(value || "");
    if (marks.length) {
      const box = document.createElement("span");
      box.className = "marks";
      box.append(...DIGITS.map((d) => {
        const mark = document.createElement("span");
        mark.textContent = marks.includes(d) ? d : "";
        return mark;
      }));
      button.replaceChildren(box);
    }
    const content = value || (marks.length ? `notes ${marks.join(" ")}` : "empty");
    button.setAttribute("aria-label",
      `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, ${content}${state.puzzle[i] ? ", given" : ""}${bad.has(i) ? ", repeated" : ""}`);
  });
  $("level").value = state.level;
  $("undo").disabled = !history.length || solved;
  $("erase").disabled = solved;
  $("notes").setAttribute("aria-pressed", notesOn);
  renderTime();
  $("status").textContent = solved
    ? `Solved in ${$("time").textContent}. Well done!`
    : bad.size
      ? "A digit repeats in a row, column or box."
      : "Fill every row, column and box with 1 to 9.";
}

function select(index) {
  selected = index;
  render();
}

function change(next) {
  history.push({ cells: state.cells, notes: state.notes });
  state = { ...state, ...next };
  save();
  render();
}

function enter(digit) {
  if (state.puzzle[selected] || isSolved(state.cells)) return;
  if (digit && notesOn) {
    if (state.cells[selected]) return;
    change({ notes: state.notes.map((n, i) => (i === selected ? n ^ (1 << digit) : n)) });
  } else if (state.cells[selected] !== digit || state.notes[selected]) {
    change(setDigit(state, selected, digit));
  }
}

function undo() {
  if (!history.length || isSolved(state.cells)) return;
  state = { ...state, ...history.pop() };
  save();
  render();
}

function toggleNotes() {
  notesOn = !notesOn;
  render();
}

function start(level) {
  const started = state.cells.some((v, i) => v !== state.puzzle[i]) && !isSolved(state.cells);
  if (started && !confirm("Start a new puzzle? Your current one will be lost.")) return render();
  state = newGame(level);
  history = [];
  selected = Math.max(0, state.cells.indexOf(0));
  save();
  render();
}

const ARROWS = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
addEventListener("keydown", (event) => {
  if (event.target === $("level") || event.altKey) return;
  if (event.ctrlKey || event.metaKey) {
    if (event.key === "z") {
      event.preventDefault();
      undo();
    }
    return;
  }
  const arrow = ARROWS[event.key];
  if (arrow) {
    event.preventDefault();
    const row = (Math.floor(selected / 9) + arrow[0] + 9) % 9;
    const col = ((selected % 9) + arrow[1] + 9) % 9;
    select(row * 9 + col);
    buttons[selected].focus();
  } else if (/^[1-9]$/.test(event.key)) enter(Number(event.key));
  else if (["0", "Backspace", "Delete"].includes(event.key)) enter(0);
  else if (event.key.toLowerCase() === "n") toggleNotes();
});
$("undo").addEventListener("click", undo);
$("erase").addEventListener("click", () => enter(0));
$("notes").addEventListener("click", toggleNotes);
$("new-game").addEventListener("click", () => start($("level").value));
$("level").addEventListener("change", () => start($("level").value));

setInterval(() => {
  if (document.hidden || isSolved(state.cells)) return;
  state = { ...state, seconds: state.seconds + 1 };
  renderTime();
}, 1000);
addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => document.hidden && save());

save();
render();
