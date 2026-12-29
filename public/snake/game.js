import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import { canTurn, isValidSave, newGame, SIZE, speed, step } from "./logic.js";

const GAME = "snake";
const $ = (id) => document.getElementById(id);
const field = $("field");
const ctx = field.getContext("2d");

const saved = loadProgress(GAME);
let state = isValidSave(saved?.state) ? saved.state : newGame();
let best = isInt(saved?.best) ? saved.best : 0;
let turns = []; // Queued so two quick turns both count.
let timer = 0;
let running = false;

const save = () => saveProgress(GAME, { state, best });

function draw() {
  const size = Math.round(field.clientWidth * devicePixelRatio);
  if (field.width !== size) field.width = field.height = size;
  const cell = size / SIZE;
  const square = (index, color, gap, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(
      (index % SIZE) * cell + gap * cell, Math.floor(index / SIZE) * cell + gap * cell,
      cell * (1 - 2 * gap), cell * (1 - 2 * gap), radius * cell,
    );
    ctx.fill();
  };
  ctx.clearRect(0, 0, size, size);
  if (state.food >= 0) square(state.food, "#fb7185", 0.14, 0.5);
  state.snake.forEach((index, i) => square(index, i ? "#4ade80" : "#bbf7d0", 0.05, 0.25));
}

function render() {
  draw();
  $("score").textContent = state.score;
  $("best").textContent = best;
  const fresh = state.score === 0 && !state.over;
  $("play").textContent = running ? "Pause" : state.over ? "Play again" : fresh ? "Start" : "Resume";
  const status = state.over
    ? state.food < 0 ? "You filled the whole field!" : `Game over. You scored ${state.score}.`
    : running || fresh
      ? "Eat the food and don't hit the walls or yourself."
      : "Paused.";
  if ($("status").textContent !== status) $("status").textContent = status;
}

function tick() {
  state = step(state, turns.shift() ?? state.direction);
  best = Math.max(best, state.score);
  if (state.over) pause();
  else {
    timer = setTimeout(tick, speed(state.score));
    render();
  }
}

function pause() {
  clearTimeout(timer);
  running = false;
  turns = [];
  save();
  render();
}

function play() {
  if (state.over) state = newGame();
  running = true;
  timer = setTimeout(tick, speed(state.score));
  render();
}

const toggle = () => (running ? pause() : play());

function turn(direction) {
  if (state.over) return;
  if (turns.length < 2 && canTurn(turns.at(-1) ?? state.direction, direction)) turns.push(direction);
  if (!running) play();
}

const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (KEYS[event.key]) {
    event.preventDefault();
    if (!event.repeat) turn(KEYS[event.key]);
  } else if (event.key === " " && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    toggle();
  }
});

let from = null;
field.addEventListener("pointerdown", (event) => {
  from = { x: event.clientX, y: event.clientY };
  field.setPointerCapture(event.pointerId);
});
field.addEventListener("pointermove", (event) => {
  if (!from) return;
  const dx = event.clientX - from.x;
  const dy = event.clientY - from.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  // Start measuring again, so one long swipe can make several turns.
  from = { x: event.clientX, y: event.clientY };
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
  else turn(dy > 0 ? "down" : "up");
});
for (const type of ["pointerup", "pointercancel"]) field.addEventListener(type, () => (from = null));

document.querySelectorAll("[data-turn]").forEach((button) =>
  button.addEventListener("click", () => turn(button.dataset.turn)));
$("play").addEventListener("click", toggle);
document.addEventListener("visibilitychange", () => document.hidden && running && pause());
addEventListener("pagehide", () => running && pause());
addEventListener("resize", draw);

save();
render();
