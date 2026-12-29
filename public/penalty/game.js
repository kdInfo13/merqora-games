import { hidePanel, showPanel } from "../js/panel.js";
import { loadProgress, saveProgress } from "../js/progress.js";
import { isInt } from "../js/random.js";
import { play, unlock } from "../js/sound.js";
import { CUP, dive, isValidKicks, LEVELS, newMatch, REST, scoreOf, shoot, step, STEP } from "./logic.js";
import { createView, W } from "./view.js";

const GAME = "penalty";
const $ = (id) => document.getElementById(id);
const canvas = $("pitch");
const view = createView(canvas);
const CAPTIONS = { goal: "GOAL!", save: "Saved!", post: "Post!", wide: "Wide!", over: "Over!" };

function load() {
  const s = loadProgress(GAME);
  const m = s?.match;
  const validMatch = isValidKicks(m) && (m.level === null || Object.hasOwn(LEVELS, m.level));
  return {
    round: isInt(s?.round, 0, CUP.length - 1) ? s.round : 0,
    cups: isInt(s?.cups) ? s.cups : 0,
    sound: s?.sound !== false,
    // An unfinished match: level is null for a cup match, which is always the current round.
    match: validMatch ? { level: m.level, you: m.you, cpu: m.cpu } : null,
  };
}

const progress = load();
let level = progress.match?.level ?? null;
let rival = findRival(); // Stays the same on the result screen, after the cup has moved on.
let match = newMatch(rival.skill, progress.match ?? undefined);
let running = false;
let caption = "";
let aim = null; // { x, y, held } while lining up a shot.
let drag = null;
let last = 0;
let spare = 0; // Time not yet simulated.
const held = new Set();

function findRival() {
  return level ? { name: "Computer", color: "#ea580c", skill: LEVELS[level] } : CUP[progress.round];
}
const save = () => saveProgress(GAME, progress);
const sound = (name) => progress.sound && play(name);
const score = () => scoreOf(match).join(" : ");
const cup = () => ({ teams: CUP, round: progress.round });

function showScore() {
  $("score").textContent = score();
  $("rival").textContent = rival.name;
}

/* Menu, pause and result */

function release() {
  drag = null;
  aim = null;
  held.clear();
}

function stop(...panel) {
  running = false;
  caption = "";
  release();
  showPanel(...panel);
}

function menu() {
  const { cups, round } = progress;
  const actions = [[round ? `Continue the cup: round ${round + 1} of ${CUP.length}` : "Play the cup", () => start(null)]];
  if (progress.match)
    actions.unshift([`Resume match (${scoreOf(progress.match).join(" : ")})`, () => start(progress.match.level, progress.match)]);
  const won = cups ? ` You have won the cup ${cups === 1 ? "once" : `${cups} times`}.` : "";
  stop("Penalty Shootout", `Next in the cup: ${CUP[round].name}. Best of 5 penalties.${won}`, actions, { cup: cup(), levels: true });
}

function start(newLevel, kicks) {
  level = newLevel;
  rival = findRival();
  match = newMatch(rival.skill, kicks);
  progress.match = { level, you: match.you, cpu: match.cpu };
  save();
  showScore();
  $("status").textContent = `You against ${rival.name}. ${match.turn === "you" ? "Your turn to shoot." : "Get ready to save."}`;
  resume();
}

function resume() {
  unlock();
  hidePanel();
  release();
  running = true;
}

function pause() {
  if (running) stop("Paused", `You ${score()} ${rival.name}`, [["Continue", resume], ["Menu", menu]]);
}

function finish(won) {
  const result = `You ${score()} ${rival.name}`;
  const again = () => start(level);
  progress.match = null;
  sound(won ? "won" : "lost");
  if (won) view.celebrate();
  if (level) stop(won ? "You win!" : "You lose", result, [["Play again", again], ["Menu", menu]]);
  else if (!won) stop("So close!", `${result}. You keep your place in the cup.`, [["Try again", again], ["Menu", menu]], { cup: cup() });
  else if (progress.round === CUP.length - 1) {
    progress.cups++;
    progress.round = 0;
    stop("You won the cup!", `${result}. Every team is beaten.`, [["Play the cup again", again], ["Menu", menu]]);
  } else {
    progress.round++;
    stop("You win!", `${result}. Next: ${CUP[progress.round].name}.`, [["Next match", again], ["Menu", menu]], { cup: cup() });
  }
  save();
  $("status").textContent = `${$("title").textContent} ${$("text").textContent}`;
  $("title").focus({ preventScroll: true });
}

/* Match loop */

function react(event) {
  view.react(event);
  if (event.type === "kick") sound("kick");
  else if (event.type === "runup") sound("whistle");
  else if (event.type === "ready") {
    caption = "";
    release();
    $("status").textContent = event.turn === "you" ? "Your turn to shoot." : "Get ready to save.";
  } else if (event.type === "result") {
    const { result, by } = event;
    caption = CAPTIONS[result];
    if (result === "goal") sound(by === "you" ? "scored" : "conceded");
    else sound(result === "save" || result === "post" ? result : "crowd");
    if (result === "goal" || by === "cpu") sound("crowd");
    showScore();
    $("status").textContent = `${by === "you" ? "Your" : "Their"} shot: ${caption} You ${score()} ${rival.name}.`;
    // A decided match can't be resumed; finish() records the result.
    const kicks = { level, you: match.you, cpu: match.cpu };
    progress.match = isValidKicks(kicks) ? kicks : null;
    save();
  } else if (event.type === "over") finish(event.winner === "you");
}

function hint() {
  if (!running) return "";
  if (match.phase === "aim" && !aim) return "Drag to aim, let go to shoot";
  if (match.phase === "ready") return "Drag to move your gloves";
  return "";
}

function frame(now) {
  // After a long gap, carry on from here instead of catching up.
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (running) {
    steer(dt);
    if (aim) aim.held += dt;
    spare += dt;
    while (spare >= STEP && running) {
      spare -= STEP;
      step(match, STEP).forEach(react);
    }
  }
  // Confetti keeps falling behind the result, but nothing moves while paused.
  view.draw(match, rival.color, running || match.phase === "over" ? dt : 0, { aim, caption, hint: hint() });
  requestAnimationFrame(frame);
}

/* Controls */

const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1],
};
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function setAim(x, y) {
  aim = { x: clamp(x, -140, 140), y: clamp(y, 5, 115), held: aim?.held ?? 0 };
}

function fire() {
  if (!aim) return;
  shoot(match, aim.x, aim.y, aim.held);
  aim = null;
}

/** Arrow keys move the aim when shooting, or the gloves when saving. */
function steer(dt) {
  if (!held.size) return;
  let [x, y] = [0, 0];
  for (const key of held) [x, y] = [x + KEYS[key][0], y + KEYS[key][1]];
  if (match.phase === "aim") setAim((aim?.x ?? 0) + x * 150 * dt, (aim?.y ?? REST.y) + y * 110 * dt);
  else if (match.turn === "cpu") dive(match, match.keeper.x + x * 40, x || y ? match.keeper.y + y * 40 : match.keeper.y);
}

const keyOf = (event) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
addEventListener("keydown", (event) => {
  if (!running || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = keyOf(event);
  if (key === "p" || key === "Escape") return pause();
  if (key === " " && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    fire();
  } else if (Object.hasOwn(KEYS, key)) {
    event.preventDefault();
    held.add(key);
  }
});
addEventListener("keyup", (event) => held.delete(keyOf(event)));
addEventListener("blur", () => held.clear());

canvas.addEventListener("pointerdown", (event) => {
  if (drag || !running || event.button) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
addEventListener("pointermove", (event) => {
  if (!running || drag?.id !== event.pointerId) return;
  const unit = W / canvas.clientWidth;
  const dx = (event.clientX - drag.x) * unit;
  const dy = (drag.y - event.clientY) * unit;
  if (match.phase === "aim") {
    // A short drag up reaches the goal; anything lower is a shot along the ground.
    if (aim || Math.hypot(dx, dy) > 14) setAim(dx * 1.3, (dy - 35) * 1.1);
  } else if (match.turn === "cpu") dive(match, dx * 1.6, REST.y + dy * 1.2);
});
addEventListener("pointerup", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  if (running) fire();
});
addEventListener("pointercancel", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  aim = null;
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
showScore();
menu();
requestAnimationFrame(frame);
