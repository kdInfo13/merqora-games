// Snow Hockey physics, computer player and scoring. No drawing or input here.
// The rink is W x H units. You defend the bottom goal, the computer the top one.
export const W = 300;
export const H = 460;
export const PUCK = 11;
export const SKATER = 22;
export const GOAL = 56; // Half the width of a goal.
export const CORNER = 60;
export const WIN_SCORE = 5;
export const STEP = 1 / 120;

const MAX_PUCK = 820;
const YOUR_SPEED = 750;
const HOLD_LIMIT = 10; // Seconds the puck may stay in one half.
const FACEOFF_TIME = 1.1;
const GOAL_TIME = 1.7;

export const LEVELS = { easy: 0.1, medium: 0.45, hard: 0.8 };

export const CUP = [
  { name: "Frostbite Foxes", color: "#ea580c", skill: 0.05 },
  { name: "Glacier Goats", color: "#0f766e", skill: 0.25 },
  { name: "Icicle Owls", color: "#7e22ce", skill: 0.45 },
  { name: "Blizzard Bears", color: "#b91c1c", skill: 0.65 },
  { name: "Polar Yetis", color: "#0f172a", skill: 0.9 },
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (a, b, t) => a + (b - a) * t;

const skater = (y) => ({ x: W / 2, y, vx: 0, vy: 0, tx: W / 2, ty: y });

/** toYou: whether the puck starts on your side. */
function faceoff(match, toYou) {
  match.phase = "faceoff";
  match.timer = FACEOFF_TIME;
  match.puck = { x: W / 2, y: H / 2 + (toYou ? 60 : -60), vx: 0, vy: 0 };
  match.you = skater(H - 70);
  match.cpu = skater(70);
  match.held = 0;
  match.think = 0;
}

export function newMatch(skill, score = [0, 0]) {
  const match = { skill, score: [...score], error: 0 };
  faceoff(match, true);
  return match;
}

/** Pushes a circle out of the rounded corners. Returns the wall's normal if it touched. */
function hitCorner(body, radius) {
  const cx = clamp(body.x, CORNER, W - CORNER);
  const cy = clamp(body.y, CORNER, H - CORNER);
  if (cx === body.x || cy === body.y) return null;
  const distance = Math.hypot(body.x - cx, body.y - cy);
  const limit = CORNER - radius;
  if (distance <= limit) return null;
  const nx = (cx - body.x) / distance;
  const ny = (cy - body.y) / distance;
  body.x = cx - nx * limit;
  body.y = cy - ny * limit;
  return [nx, ny];
}

/** Keeps a point where a skater can stand: on the ice and in their own half. */
export function keepInHalf(point, isYou) {
  point.x = clamp(point.x, SKATER, W - SKATER);
  point.y = isYou ? clamp(point.y, H / 2 + SKATER, H - SKATER) : clamp(point.y, SKATER, H / 2 - SKATER);
  hitCorner(point, SKATER);
  return point;
}

function moveSkater(body, maxSpeed, gain, isYou, dt) {
  const target = keepInHalf({ x: body.tx, y: body.ty }, isYou);
  let vx = (target.x - body.x) * gain;
  let vy = (target.y - body.y) * gain;
  const speed = Math.hypot(vx, vy);
  if (speed > maxSpeed) [vx, vy] = [(vx / speed) * maxSpeed, (vy / speed) * maxSpeed];
  body.vx = vx;
  body.vy = vy;
  body.x += vx * dt;
  body.y += vy * dt;
  keepInHalf(body, isYou);
}

/** Bounces the puck off a surface with normal n that moves at (vx, vy). Returns the impact speed. */
function bounce(puck, nx, ny, elasticity, vx = 0, vy = 0) {
  const speed = (puck.vx - vx) * nx + (puck.vy - vy) * ny;
  if (speed >= 0) return 0;
  puck.vx -= (1 + elasticity) * speed * nx;
  puck.vy -= (1 + elasticity) * speed * ny;
  return -speed;
}

function hitCircle(puck, body, radius, elasticity) {
  const dx = puck.x - body.x;
  const dy = puck.y - body.y;
  const distance = Math.hypot(dx, dy);
  const reach = PUCK + radius;
  if (distance >= reach) return 0;
  const [nx, ny] = distance ? [dx / distance, dy / distance] : [0, 1];
  puck.x = body.x + nx * reach;
  puck.y = body.y + ny * reach;
  return bounce(puck, nx, ny, elasticity, body.vx, body.vy);
}

const POSTS = [0, H].flatMap((y) => [-GOAL, GOAL].map((dx) => ({ x: W / 2 + dx, y, vx: 0, vy: 0 })));

function hitWalls(puck) {
  let power = 0;
  const inMouth = Math.abs(puck.x - W / 2) < GOAL;
  if (puck.x < PUCK) [puck.x, power] = [PUCK, bounce(puck, 1, 0, 0.88)];
  if (puck.x > W - PUCK) [puck.x, power] = [W - PUCK, bounce(puck, -1, 0, 0.88)];
  if (inMouth) {
    for (const post of POSTS) power = Math.max(power, hitCircle(puck, post, 0, 0.8));
  } else {
    if (puck.y < PUCK) [puck.y, power] = [PUCK, bounce(puck, 0, 1, 0.88)];
    if (puck.y > H - PUCK) [puck.y, power] = [H - PUCK, bounce(puck, 0, -1, 0.88)];
    const normal = hitCorner(puck, PUCK);
    if (normal) power = Math.max(power, bounce(puck, ...normal, 0.88));
  }
  return power;
}

/** Where the puck will be, counting bounces off the side walls. */
function foldX(x) {
  const span = W - 2 * PUCK;
  const t = (((x - PUCK) % (2 * span)) + 2 * span) % (2 * span);
  return PUCK + (t > span ? 2 * span - t : t);
}

/** Decides where the skater defending the top goal should go. */
export function chooseTarget(me, puck, skill, error) {
  const speed = Math.hypot(puck.vx, puck.vy);
  const home = { x: mix(W / 2, puck.x, 0.35), y: 62 };
  const incoming = puck.vy < -60 && speed > mix(160, 380, skill);
  if (incoming) {
    const time = Math.max(0, (home.y - puck.y) / puck.vy);
    return { x: clamp(foldX(puck.x + puck.vx * time) + error * 0.6, W / 2 - GOAL - 8, W / 2 + GOAL + 8), y: home.y };
  }
  const leaving = puck.vy > 200;
  if (puck.y > H / 2 + PUCK || leaving) return home;

  const x = puck.x + puck.vx * 0.08;
  const y = puck.y + puck.vy * 0.08;
  // Against the back wall there is no room behind the puck, so knock it round the corner.
  if (y < SKATER + 16) return { x, y };
  const aim = { x: W / 2 + error - x, y: H - y };
  const length = Math.hypot(aim.x, aim.y);
  const dx = aim.x / length;
  const dy = aim.y / length;
  const gap = Math.hypot(x - me.x, y - me.y) || 1;
  const lined = ((x - me.x) * dx + (y - me.y) * dy) / gap;
  if (lined > 0.8 && gap < 80) return { x: x + dx * 70, y: y + dy * 70 };
  if (me.y > y - 12) {
    // The puck is behind: skate round it on the side with more space.
    const nearWall = x < 80 || x > W - 80;
    const side = nearWall ? (x < W / 2 ? 1 : -1) : me.x < x ? -1 : 1;
    return { x: x + side * 46, y: y - 44 };
  }
  return { x: x - dx * 46, y: y - dy * 46 };
}

function moveComputer(match, dt, random) {
  const { cpu, puck, skill } = match;
  match.think -= dt;
  if (match.think <= 0) {
    match.think = mix(0.2, 0.04, skill);
    // A new misjudgement now and then, not on every decision, so it moves steadily.
    if (random() < 0.15) match.error = (random() * 2 - 1) * mix(95, 34, skill);
    const target = chooseTarget(cpu, puck, skill, match.error);
    cpu.tx = target.x;
    cpu.ty = target.y;
  }
  moveSkater(cpu, mix(150, 430, skill), 12, false, dt);
}

/**
 * Advances the match by dt seconds, changing it in place.
 * Returns what happened, for sounds and effects: hit, wall, goal, start, delay, over.
 */
export function step(match, dt, random = Math.random) {
  const events = [];
  const { puck, you, cpu } = match;
  if (match.phase === "over") return events;
  if (match.phase === "goal") {
    match.timer -= dt;
    if (match.timer <= 0) {
      if (Math.max(...match.score) >= WIN_SCORE) {
        match.phase = "over";
        events.push({ type: "over" });
      } else faceoff(match, match.conceded === "you");
    }
    return events;
  }
  moveSkater(you, YOUR_SPEED, 22, true, dt);
  if (match.phase === "faceoff") {
    // Skaters may move into place but can't touch the puck yet.
    const dx = you.x - puck.x;
    const dy = you.y - puck.y;
    const distance = Math.hypot(dx, dy) || 1;
    const reach = PUCK + SKATER + 2;
    if (distance < reach) {
      you.x = puck.x + (dx / distance) * reach;
      you.y = puck.y + (dy / distance) * reach;
      keepInHalf(you, true);
    }
    match.timer -= dt;
    if (match.timer <= 0) {
      match.phase = "play";
      events.push({ type: "start" });
    }
    return events;
  }

  moveComputer(match, dt, random);
  puck.x += puck.vx * dt;
  puck.y += puck.vy * dt;
  const slow = Math.exp(-0.3 * dt);
  puck.vx *= slow;
  puck.vy *= slow;

  for (const body of [you, cpu]) {
    const power = hitCircle(puck, body, SKATER, 0.7);
    if (power > 25) events.push({ type: "hit", x: (puck.x + body.x) / 2, y: (puck.y + body.y) / 2, power });
  }
  const wall = hitWalls(puck);
  if (wall > 40) events.push({ type: "wall", x: puck.x, y: puck.y, power: wall });
  // If the puck is squeezed against a wall, the skater gives way.
  for (const body of [you, cpu]) {
    const dx = body.x - puck.x;
    const dy = body.y - puck.y;
    const distance = Math.hypot(dx, dy) || 1;
    const overlap = PUCK + SKATER - distance;
    if (overlap <= 0) continue;
    body.x += (dx / distance) * overlap;
    body.y += (dy / distance) * overlap;
    keepInHalf(body, body === you);
  }
  const speed = Math.hypot(puck.vx, puck.vy);
  if (speed > MAX_PUCK) {
    puck.vx *= MAX_PUCK / speed;
    puck.vy *= MAX_PUCK / speed;
  }

  if (puck.y < 0 || puck.y > H) {
    const scorer = puck.y < 0 ? "you" : "cpu";
    match.score[scorer === "you" ? 0 : 1]++;
    match.conceded = scorer === "you" ? "cpu" : "you";
    match.phase = "goal";
    match.timer = GOAL_TIME;
    events.push({ type: "goal", scorer, x: puck.x, y: clamp(puck.y, 0, H) });
    return events;
  }
  const half = puck.y > H / 2;
  match.held = half === match.half ? match.held + dt : 0;
  match.half = half;
  if (match.held > HOLD_LIMIT) {
    faceoff(match, !half);
    events.push({ type: "delay" });
  }
  return events;
}
