// Penalty Shootout rules, both keepers and shot results. No drawing or input here.
// Positions are on the goal: x runs from -GOAL_W to GOAL_W, y is the height above the grass.
import { isInt } from "../js/random.js";

export const GOAL_W = 110;
export const GOAL_H = 80;
export const KICKS = 5;
export const STEP = 1 / 120;
export const REST = { x: 0, y: 30 }; // Where a keeper's gloves wait.
const REACH = 21; // How close the gloves must be to stop the ball.
const BODY = 16;
const POST = 5;
const YOUR_KEEPER_SPEED = 215;

export const TIMES = { ready: 0.9, yourRunup: 0.4, theirRunup: 1.1, flight: 0.5, result: 1.6 };

export const LEVELS = { easy: 0.1, medium: 0.45, hard: 0.8 };

export const CUP = [
  { name: "Rooftop Rovers", color: "#ea580c", skill: 0.05 },
  { name: "Harbour Herons", color: "#0f766e", skill: 0.25 },
  { name: "Canyon Comets", color: "#b91c1c", skill: 0.45 },
  { name: "Midnight Moles", color: "#0f172a", skill: 0.62 },
  { name: "Golden Gulls", color: "#a16207", skill: 0.8 },
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (a, b, t) => a + (b - a) * t;
const goals = (kicks) => kicks.filter(Boolean).length;

/** You always shoot first, so equal numbers of kicks mean it's your turn. */
export const turnOf = ({ you, cpu }) => (you.length === cpu.length ? "you" : "cpu");

export const scoreOf = ({ you, cpu }) => [goals(you), goals(cpu)];

/** "you", "cpu", or null while it's undecided. */
export function winnerOf({ you, cpu }) {
  const [a, b] = [goals(you), goals(cpu)];
  if (you.length > KICKS || cpu.length > KICKS) {
    // Sudden death: only compare after both have kicked.
    if (you.length !== cpu.length || a === b) return null;
    return a > b ? "you" : "cpu";
  }
  if (a > b + KICKS - cpu.length) return "you";
  if (b > a + KICKS - you.length) return "cpu";
  return null;
}

function nextKick(match) {
  match.turn = turnOf(match);
  match.phase = match.turn === "you" ? "aim" : "ready";
  match.timer = match.turn === "you" ? 0 : TIMES.ready;
  match.shot = null;
  match.result = null;
  match.lean = 0;
  match.keeper = { ...REST, tx: REST.x, ty: REST.y };
}

export function newMatch(skill, kicks = { you: [], cpu: [] }) {
  const match = { skill, you: [...kicks.you], cpu: [...kicks.cpu] };
  nextKick(match);
  return match;
}

/** Holding the aim for longer than this makes the shot less accurate. */
export const spreadAfter = (seconds) => 4 + clamp(seconds - 1.2, 0, 2.5) * 9;

/** Your shot at (x, y), after aiming for `held` seconds. */
export function shoot(match, x, y, held = 0, random = Math.random) {
  if (match.phase !== "aim") return false;
  const spread = spreadAfter(held);
  const angle = random() * Math.PI * 2;
  const distance = Math.sqrt(random()) * spread;
  match.shot = {
    x: clamp(x + Math.cos(angle) * distance, -170, 170),
    y: clamp(y + Math.sin(angle) * distance, 5, 150),
    time: TIMES.flight,
  };
  match.phase = "runup";
  match.timer = TIMES.yourRunup;
  return true;
}

function planTheirShot(match, random) {
  const { skill } = match;
  const side = random() < 0.5 ? -1 : 1;
  const wide = random() < 0.07;
  match.shot = {
    x: side * (wide ? GOAL_W + 14 : mix(mix(30, 60, skill), mix(98, 101, skill), random())),
    y: mix(8, mix(54, 72, skill), random()),
    time: mix(0.53, 0.45, skill),
  };
  // Strikers lean towards their shot, but better ones sometimes bluff.
  match.lean = random() < mix(0.92, 0.6, skill) ? side : -side;
}

function planTheirDive(match, random) {
  const { skill, shot, keeper } = match;
  match.react = mix(0.21, 0.12, skill);
  if (random() < mix(0.3, 0.6, skill)) {
    const error = mix(42, 25, skill);
    keeper.nx = shot.x + (random() * 2 - 1) * error;
    keeper.ny = shot.y + (random() * 2 - 1) * error * 0.5;
  } else {
    keeper.nx = (random() < 0.5 ? -1 : 1) * mix(40, 90, random());
    keeper.ny = mix(12, 60, random());
  }
  const limit = mix(56, 74, skill);
  keeper.nx = clamp(keeper.nx, -limit, limit);
  keeper.ny = clamp(keeper.ny, 10, 66);
}

/** Moves your gloves towards a point on the goal. */
export function dive(match, x, y) {
  if (match.turn !== "cpu") return;
  match.keeper.tx = clamp(x, -GOAL_W + 8, GOAL_W - 8);
  match.keeper.ty = clamp(y, 8, GOAL_H - 4);
}

function moveKeeper(keeper, speed, dt) {
  const dx = keeper.tx - keeper.x;
  const dy = keeper.ty - keeper.y;
  const distance = Math.hypot(dx, dy);
  const part = distance > speed * dt ? (speed * dt) / distance : 1;
  keeper.x += dx * part;
  keeper.y += dy * part;
}

/** What happens when the ball reaches the goal: goal, save, post, wide or over. */
export function resultOf(shot, keeper) {
  const side = Math.abs(shot.x);
  if (side > GOAL_W + POST) return "wide";
  if (shot.y > GOAL_H + POST) return "over";
  if (side > GOAL_W - POST || shot.y > GOAL_H - POST) return "post";
  const gloves = Math.hypot(shot.x - keeper.x, shot.y - keeper.y);
  // The keeper's body trails behind the gloves.
  const body = Math.hypot(shot.x - keeper.x * 0.6, shot.y - keeper.y * 0.6);
  return gloves < REACH || body < BODY ? "save" : "goal";
}

/**
 * Advances the match by dt seconds, changing it in place.
 * Returns what happened, for sounds and effects: ready, runup, kick, result, over.
 */
export function step(match, dt, random = Math.random) {
  const { phase, turn, keeper } = match;
  if (phase === "aim" || phase === "over") return [];
  match.timer -= dt;

  if (turn === "cpu" && phase !== "result") moveKeeper(keeper, YOUR_KEEPER_SPEED, dt);
  if (turn === "you" && phase === "flight") {
    match.react -= dt;
    if (match.react <= 0) {
      keeper.tx = keeper.nx;
      keeper.ty = keeper.ny;
    }
    moveKeeper(keeper, mix(200, 265, match.skill), dt);
  }
  if (match.timer > 0) return [];

  if (phase === "ready") {
    planTheirShot(match, random);
    match.phase = "runup";
    match.timer = TIMES.theirRunup;
    return [{ type: "runup" }];
  }
  if (phase === "runup") {
    if (turn === "you") planTheirDive(match, random);
    match.phase = "flight";
    match.timer = match.shot.time;
    return [{ type: "kick" }];
  }
  if (phase === "flight") {
    match.result = resultOf(match.shot, keeper);
    match[turn].push(match.result === "goal");
    match.phase = "result";
    match.timer = TIMES.result;
    return [{ type: "result", result: match.result, by: turn, x: match.shot.x, y: match.shot.y }];
  }
  const winner = winnerOf(match);
  if (winner) {
    match.phase = "over";
    return [{ type: "over", winner }];
  }
  nextKick(match);
  return [{ type: "ready", turn: match.turn }];
}

const isKicks = (list) => Array.isArray(list) && list.length < 100 && list.every((k) => typeof k === "boolean");

export const isValidKicks = (k) =>
  Boolean(k) && isKicks(k.you) && isKicks(k.cpu) && isInt(k.you.length - k.cpu.length, 0, 1) && !winnerOf(k);
