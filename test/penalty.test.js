import assert from "node:assert/strict";
import { test } from "node:test";
import { CUP, dive, isValidKicks, newMatch, resultOf, scoreOf, shoot, step, STEP, winnerOf } from "../public/penalty/logic.js";

// Repeatable random numbers, so results don't change between runs.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const kicks = (you, cpu) => ({ you: [...you].map((k) => k === "1"), cpu: [...cpu].map((k) => k === "1") });
const run = (match, seconds, random) => {
  const events = [];
  for (let i = 0; i < seconds / STEP; i++) events.push(...step(match, STEP, random));
  return events;
};

test("knows when a shootout is decided", () => {
  assert.equal(winnerOf(kicks("", "")), null);
  assert.equal(winnerOf(kicks("111", "00")), null);
  assert.equal(winnerOf(kicks("111", "000")), "you");
  assert.equal(winnerOf(kicks("1000", "111")), "cpu");
  assert.equal(winnerOf(kicks("11111", "1111")), null);
  assert.equal(winnerOf(kicks("11111", "11110")), "you");
  assert.equal(winnerOf(kicks("11111", "11111")), null);
});
test("sudden death waits for both kicks", () => {
  assert.equal(winnerOf(kicks("111111", "11111")), null);
  assert.equal(winnerOf(kicks("111110", "11111")), null);
  assert.equal(winnerOf(kicks("111111", "111110")), "you");
  assert.equal(winnerOf(kicks("111110", "111111")), "cpu");
});
test("shot results", () => {
  const keeper = { x: 0, y: 30 };
  assert.equal(resultOf({ x: 5, y: 35 }, keeper), "save");
  assert.equal(resultOf({ x: 90, y: 60 }, keeper), "goal");
  assert.equal(resultOf({ x: 110, y: 20 }, keeper), "post");
  assert.equal(resultOf({ x: 0, y: 80 }, keeper), "post");
  assert.equal(resultOf({ x: -130, y: 20 }, keeper), "wide");
  assert.equal(resultOf({ x: 0, y: 100 }, keeper), "over");
});

/**
 * Plays a match with a stand-in for the player: aims near the corners with some error,
 * and as keeper follows the lean, then moves to the ball after a human-like delay.
 */
function play(skill, seed) {
  const random = seeded(seed);
  const wobble = (size) => (random() + random() - 1) * size;
  const match = newMatch(skill);
  let seconds = 0;
  while (match.phase !== "over" && seconds < 900) {
    if (match.phase === "aim") shoot(match, (random() < 0.5 ? -1 : 1) * (76 + wobble(26)), 40 + wobble(36), 0.8, random);
    if (match.turn === "cpu" && match.shot) {
      if (match.phase === "runup" && match.timer < 0.25) dive(match, match.lean * 35, 30);
      if (match.phase === "flight" && match.shot.time - match.timer > 0.36) dive(match, match.shot.x + wobble(20), match.shot.y + wobble(20));
    }
    step(match, STEP, random);
    seconds += STEP;
  }
  return { match, seconds };
}
test("matches always finish with a winner", () => {
  for (let seed = 0; seed < 60; seed++) {
    const { match, seconds } = play((seed % 10) / 10, seed);
    assert.ok(winnerOf(match));
    assert.ok(seconds < 200, `${seconds}s`);
  }
});
test("each cup team is harder to beat than the one before", () => {
  const rows = CUP.map(({ skill }) => {
    const total = { won: 0, scored: 0, shots: 0, saved: 0, faced: 0 };
    for (let i = 0; i < 400; i++) {
      const { match } = play(skill, i + 1000);
      const [a, b] = scoreOf(match);
      total.won += winnerOf(match) === "you";
      total.scored += a;
      total.shots += match.you.length;
      total.saved += match.cpu.length - b;
      total.faced += match.cpu.length;
    }
    return { won: total.won / 400, scored: total.scored / total.shots, stopped: total.saved / total.faced };
  });
  rows.forEach((r, i) => console.log(CUP[i].name, Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join("  ")));
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].won < rows[i - 1].won);
});
test("a full kick runs in order, and only one shot counts", () => {
  const match = newMatch(0);
  assert.ok(shoot(match, 95, 60, 0, seeded(1)));
  assert.ok(!shoot(match, 0, 0));
  assert.deepEqual(run(match, 3, seeded(2)).map((e) => e.type), ["kick", "result", "ready"]);
  assert.equal(match.you.length, 1);
  assert.equal(match.turn, "cpu");
});
test("checks saved kicks", () => {
  assert.ok(isValidKicks(kicks("101", "11")));
  assert.ok(!isValidKicks(kicks("1", "111")));
  assert.ok(!isValidKicks(kicks("111", "000")));
  assert.ok(!isValidKicks({ you: [1], cpu: [] }));
});
