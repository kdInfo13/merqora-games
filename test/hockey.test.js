import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseTarget, CORNER, CUP, H, newMatch, PUCK, SKATER, step, STEP, W, WIN_SCORE } from "../public/hockey/logic.js";

// Repeatable random numbers, so results don't change between runs.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plays a match with a stand-in for the player: the same brain, seen from the other end. */
function play(skill, yourSkill, seed, check = () => {}) {
  const random = seeded(seed);
  const match = newMatch(skill);
  const flip = (b) => ({ x: b.x, y: H - b.y, vx: b.vx, vy: -b.vy });
  const speed = 150 + 280 * yourSkill;
  let error = 0;
  let seconds = 0;
  let delays = 0;
  while (match.phase !== "over" && seconds < 1200) {
    const frame = Math.round(seconds / STEP);
    if (frame % Math.round((0.2 - 0.16 * yourSkill) / STEP) === 0) {
      if (random() < 0.15) error = (random() * 2 - 1) * (95 - 61 * yourSkill);
      match.aim = chooseTarget(flip(match.you), flip(match.puck), yourSkill, error);
    }
    // Limit the stand-in's speed by moving its target only a little way ahead.
    const dx = match.aim.x - match.you.x;
    const dy = H - match.aim.y - match.you.y;
    const reach = Math.min(1, speed / 22 / (Math.hypot(dx, dy) || 1));
    match.you.tx = match.you.x + dx * reach;
    match.you.ty = match.you.y + dy * reach;
    delays += step(match, STEP, random).filter((e) => e.type === "delay").length;
    seconds += STEP;
    check(match);
  }
  return { match, seconds, delays };
}

test("nothing leaves the rink or breaks during full matches", () => {
  for (let seed = 0; seed < 12; seed++)
    play(seed / 12, 1 - seed / 12, seed, ({ puck, you, cpu, phase }) => {
      for (const b of [puck, you, cpu]) assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy));
      assert.ok(puck.x >= PUCK - 1 && puck.x <= W - PUCK + 1, `puck x ${puck.x}`);
      if (phase === "play") assert.ok(puck.y >= 0 && puck.y <= H);
      assert.ok(you.y >= H / 2 + SKATER - 0.01 && cpu.y <= H / 2 - SKATER + 0.01);
    });
});
test("matches finish in a sensible time, without many delays", () => {
  const games = Array.from({ length: 20 }, (_, i) => play(0.45, 0.45, i + 100));
  for (const { match } of games) assert.equal(Math.max(...match.score), WIN_SCORE);
  const average = games.reduce((sum, g) => sum + g.seconds, 0) / games.length;
  assert.ok(average > 25 && average < 300, `average ${average}s`);
  assert.ok(games.reduce((sum, g) => sum + g.delays, 0) < 20);
});
test("each cup opponent is harder than the one before", () => {
  const share = CUP.map(({ skill }) => {
    let [us, them] = [0, 0];
    for (let i = 0; i < 40; i++) {
      const { score } = play(skill, 0.45, i + 500).match;
      us += score[0];
      them += score[1];
    }
    return them / (us + them);
  });
  console.log("share of goals by opponent:", share.map((s) => s.toFixed(2)).join(" "));
  for (let i = 1; i < share.length; i++) assert.ok(share[i] > share[i - 1], share.join(" "));
});
test("scoring: goals count, and the fifth ends the match", () => {
  const match = newMatch(0, [4, 2]);
  match.phase = "play";
  match.cpu.x = 40;
  Object.assign(match.puck, { x: W / 2, y: 20, vx: 0, vy: -600 });
  const seen = [];
  for (let i = 0; i < 400; i++) seen.push(...step(match, STEP).map((e) => e.type));
  assert.deepEqual(match.score, [5, 2]);
  assert.equal(match.phase, "over");
  assert.ok(seen.includes("goal") && seen.includes("over"));
});
test("a shot beside the goal bounces back", () => {
  const match = newMatch(0);
  match.phase = "play";
  match.cpu.x = 250;
  Object.assign(match.puck, { x: CORNER + 5, y: 30, vx: 0, vy: -300 });
  for (let i = 0; i < 20; i++) step(match, STEP);
  assert.ok(match.puck.vy > 0);
  assert.deepEqual(match.score, [0, 0]);
});
test("holding the puck too long gives it away", () => {
  const match = newMatch(0);
  const seen = [];
  for (let i = 0; i < 12.5 / STEP; i++) seen.push(...step(match, STEP).map((e) => e.type));
  assert.ok(seen.includes("delay"));
  assert.ok(match.puck.y < H / 2);
});
