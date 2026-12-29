import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import { CUP, H, keepInHalf, LEVELS, newMatch, step, STEP, W, WIN_SCORE } from "./logic.js";
import { play, unlock } from "./sound.js";
import { createView, MARGIN } from "./view.js";

const GAME = "hockey";
const $ = (id) => document.getElementById(id);
const canvas = $("ice");
const view = createView(canvas);

function load() {
  const s = loadProgress(GAME);
  const m = s?.match;
  const round = isInt(s?.round, 0, CUP.length - 1) ? s.round : 0;
  const validMatch = Array.isArray(m?.score) && m.score.length === 2 &&
    m.score.every((v) => isInt(v, 0, WIN_SCORE - 1)) && (m.level === null || Object.hasOwn(LEVELS, m.level));
  return {
    round,
    cups: isInt(s?.cups) ? s.cups : 0,
    sound: s?.sound !== false,
    // An unfinished match: level is null for a cup match, which is always the current round.
    match: validMatch ? { level: m.level, score: m.score } : null,
  };
}

const progress = load();
let match = newMatch(0);
let level = null;
let running = false;
let caption = ""; // Large text over the ice.
let last = 0;
let spare = 0; // Time not yet simulated.

const save = () => saveProgress(GAME, progress);
const sound = (name, power) => progress.sound && play(name, power);
const findRival = () => (level ? { name: "Computer", color: "#ea580c", skill: LEVELS[level] } : CUP[progress.round]);
let rival = findRival(); // Stays the same on the result screen, after the cup has moved on.

function showScore() {
  $("score").textContent = match.score.join(" : ");
  $("rival").textContent = rival.name;
}

/* Panel: menu, pause and result */

function showPanel(title, text, actions, { cup = false, levels = false } = {}) {
  running = false;
  caption = "";
  $("title").textContent = title;
  $("text").textContent = text;
  $("rounds").hidden = !cup;
  $("rounds").replaceChildren(...CUP.map((team, i) => {
    const dot = document.createElement("li");
    dot.className = i < progress.round ? "won" : i === progress.round ? "now" : "";
    dot.setAttribute("aria-label", `${team.name}${i < progress.round ? ", beaten" : i === progress.round ? ", next" : ""}`);
    return dot;
  }));
  $("actions").replaceChildren(...actions.map(([label, action], i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = i ? "plain" : "";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  }));
  $("levels").hidden = !levels;
  $("panel").hidden = false;
  $("pause").disabled = true;
}

function menu() {
  const { cups, round } = progress;
  const actions = [[round ? `Continue the cup: round ${round + 1} of ${CUP.length}` : "Play the Snow Cup", () => start(null)]];
  if (progress.match)
    actions.unshift([`Resume match (${progress.match.score.join(" : ")})`, () => start(progress.match.level, progress.match.score)]);
  const won = cups ? ` You have won the cup ${cups === 1 ? "once" : `${cups} times`}.` : "";
  showPanel("Snow Hockey", `Next in the cup: ${CUP[round].name}. First to ${WIN_SCORE} goals wins.${won}`, actions, { cup: true, levels: true });
}

function start(newLevel, score) {
  level = newLevel;
  rival = findRival();
  match = newMatch(rival.skill, score);
  progress.match = { level, score: match.score };
  save();
  showScore();
  resume();
  $("status").textContent = `You against ${rival.name}. Get ready.`;
}

function resume() {
  unlock();
  $("panel").hidden = true;
  $("pause").disabled = false;
  held.clear();
  drag = null;
  running = true;
  document.activeElement?.blur();
}

function pause() {
  if (!running) return;
  showPanel("Paused", `You ${match.score.join(" : ")} ${rival.name}`, [["Continue", resume], ["Menu", menu]]);
}

function finish() {
  const won = match.score[0] > match.score[1];
  const result = `You ${match.score.join(" : ")} ${rival.name}`;
  const again = () => start(level);
  progress.match = null;
  sound(won ? "won" : "lost");
  if (won) view.celebrate();
  if (level) showPanel(won ? "You win!" : "You lose", result, [["Play again", again], ["Menu", menu]]);
  else if (!won) showPanel("So close!", `${result}. You keep your place in the cup.`, [["Try again", again], ["Menu", menu]], { cup: true });
  else if (progress.round === CUP.length - 1) {
    progress.cups++;
    progress.round = 0;
    showPanel("You won the Snow Cup!", `${result}. Every team is beaten.`, [["Play the cup again", again], ["Menu", menu]]);
  } else {
    progress.round++;
    showPanel("You win!", `${result}. Next: ${CUP[progress.round].name}.`, [["Next match", again], ["Menu", menu]], { cup: true });
  }
  save();
  $("status").textContent = `${$("title").textContent} ${$("text").textContent}`;
  $("title").focus({ preventScroll: true });
}

/* Match loop */

function react(event) {
  view.react(event);
  if (event.type === "hit" || event.type === "wall") sound(event.type, event.power);
  else if (event.type === "start") {
    sound("whistle");
    caption = "";
  } else if (event.type === "delay") {
    $("status").textContent = "The puck stayed in one half too long, so it goes to the other side.";
  } else if (event.type === "goal") {
    const yours = event.scorer === "you";
    sound(yours ? "scored" : "conceded");
    caption = yours ? "GOAL!" : "They score!";
    showScore();
    $("status").textContent = `${yours ? "You scored." : `${rival.name} scored.`} ${match.score.join(" to ")}.`;
    // A decided match can't be resumed; finish() records the result.
    if (Math.max(...match.score) < WIN_SCORE) {
      progress.match = { level, score: match.score };
      save();
    }
  } else if (event.type === "over") finish();
}

function frame(now) {
  // After a long gap, carry on from here instead of catching up.
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (running) {
    steer();
    spare += dt;
    while (spare >= STEP && running) {
      spare -= STEP;
      step(match, STEP).forEach(react);
    }
    if (match.phase === "faceoff") caption = match.timer > 0.45 ? "Ready" : "Go!";
  }
  // Snow and confetti keep moving behind the result, but not while paused.
  view.draw(match, rival.color, running || match.phase === "over" ? dt : 0, caption);
  requestAnimationFrame(frame);
}

/* Controls */

const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
};
const held = new Set();
let drag = null;

function aim(x, y) {
  const point = keepInHalf({ x, y }, true);
  match.you.tx = point.x;
  match.you.ty = point.y;
}

function steer() {
  if (!held.size) return;
  let [x, y] = [0, 0];
  for (const key of held) [x, y] = [x + KEYS[key][0], y + KEYS[key][1]];
  const length = Math.hypot(x, y) || 1;
  aim(match.you.x + (x / length) * 19, match.you.y + (y / length) * 19);
}

const keyOf = (event) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
addEventListener("keydown", (event) => {
  if (!running || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = keyOf(event);
  if (key === "p" || key === "Escape") return pause();
  if (!Object.hasOwn(KEYS, key)) return;
  event.preventDefault();
  held.add(key);
});
addEventListener("keyup", (event) => held.delete(keyOf(event)));
addEventListener("blur", () => held.clear());

canvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || drag || !running) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
addEventListener("pointermove", (event) => {
  if (!running) return;
  const box = canvas.getBoundingClientRect();
  const unit = W / box.width;
  if (event.pointerType === "mouse") {
    aim((event.clientX - box.left) * unit, (event.clientY - box.top) * unit - MARGIN);
  } else if (drag?.id === event.pointerId) {
    // Fingers move the player by the distance dragged, so they never have to cover it.
    aim(match.you.tx + (event.clientX - drag.x) * unit * 1.35, match.you.ty + (event.clientY - drag.y) * unit * 1.35);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }
});
for (const type of ["pointerup", "pointercancel"])
  addEventListener(type, (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });

$("pause").addEventListener("click", pause);
$("sound").addEventListener("click", () => {
  progress.sound = !progress.sound;
  $("sound").setAttribute("aria-pressed", progress.sound);
  if (progress.sound) unlock();
  save();
});
$("levels").addEventListener("click", (event) => {
  const { level: chosen } = event.target.dataset;
  if (chosen) start(chosen);
});
document.addEventListener("visibilitychange", () => document.hidden && pause());

$("sound").setAttribute("aria-pressed", progress.sound);
if (progress.match) {
  level = progress.match.level;
  rival = findRival();
  match = newMatch(rival.skill, progress.match.score);
}
showScore();
menu();
requestAnimationFrame(frame);
