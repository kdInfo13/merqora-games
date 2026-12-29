// Draws the goal, players, ball and effects. Reads the match but never changes it.
import { GOAL_H, GOAL_W, KICKS, spreadAfter, TIMES } from "./logic.js";

export const W = 300;
export const H = 450;
const LINE = 205; // Screen height of the goal line.
const SPOT = { x: 150, y: 378 };
const YOU = "#2563eb";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const between = (min, max) => min + Math.random() * (max - min);
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - t) ** 2;

export const goalToScreen = ({ x, y }) => ({ x: W / 2 + x, y: LINE - y });

export function createView(canvas) {
  const ctx = canvas.getContext("2d");
  const back = document.createElement("canvas");
  let scale = 1;
  let shake = 0;
  let parts = [];
  let time = 0;

  /** The stands and pitch never change, so they are painted once for each size. */
  function paintBack() {
    back.width = canvas.width;
    back.height = canvas.height;
    const g = back.getContext("2d");
    g.scale(scale, scale);
    const sky = g.createLinearGradient(0, 0, 0, LINE);
    sky.addColorStop(0, "#0b1533");
    sky.addColorStop(1, "#27407a");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, LINE);
    const shirts = ["#f8fafc", "#fca5a5", "#93c5fd", "#fde68a", "#c4b5fd", "#86efac"];
    for (let row = 0; row < 11; row++)
      for (let x = (row % 2) * 4 - 2; x < W; x += 8) {
        const y = 62 + row * 10;
        g.globalAlpha = between(0.35, 0.75);
        g.fillStyle = shirts[Math.floor(Math.random() * shirts.length)];
        g.fillRect(x + between(-1, 1), y, 6, 6);
        g.fillStyle = "#e7b994";
        g.beginPath();
        g.arc(x + 3, y - 2, 2.4, 0, 7);
        g.fill();
      }
    g.globalAlpha = 1;
    g.fillStyle = "#1e1b4b";
    g.fillRect(0, 172, W, 28);
    g.fillStyle = "#c4b5fd";
    g.font = "700 11px system-ui, sans-serif";
    g.textAlign = "center";
    for (const x of [22, 278]) g.fillText("MERQORA", x + (x < 150 ? 8 : -8), 190);
    // Grass, with stripes that widen towards the front.
    let y = 200;
    for (let i = 0; y < H; i++) {
      const height = 12 + i * 7;
      g.fillStyle = i % 2 ? "#1c8a45" : "#1f9a4d";
      g.fillRect(0, y, W, height + 1);
      y += height;
    }
    g.strokeStyle = "#ffffffcc";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, LINE);
    g.lineTo(W, LINE);
    g.moveTo(14, LINE);
    g.lineTo(-10, 246);
    g.lineTo(W + 10, 246);
    g.lineTo(W - 14, LINE);
    g.stroke();
    g.fillStyle = "#ffffffcc";
    g.beginPath();
    g.ellipse(SPOT.x, SPOT.y + 9, 9, 4, 0, 0, 7);
    g.fill();
  }

  function resize() {
    const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (!width || canvas.width === width) return;
    scale = width / W;
    canvas.width = width;
    canvas.height = Math.round(H * scale);
    paintBack();
  }

  function circle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }

  function limb(points, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  }

  function drawGoal(match) {
    const [left, right, top] = [W / 2 - GOAL_W, W / 2 + GOAL_W, LINE - GOAL_H];
    // The net bulges where a goal went in.
    const since = match.phase === "result" ? TIMES.result - match.timer : 0;
    const hit = match.result === "goal" && since ? goalToScreen(match.shot) : null;
    const push = hit ? 9 * Math.exp(-since * 4) * Math.cos(since * 12) : 0;
    const bend = (x, y) => {
      if (!push) return [x, y];
      const near = Math.exp(-((x - hit.x) ** 2 + (y - hit.y) ** 2) / 900);
      return [x + (x - hit.x) * near * 0.3, y - push * near];
    };
    ctx.fillStyle = "#0f172a40";
    ctx.fillRect(left, top, GOAL_W * 2, GOAL_H);
    ctx.strokeStyle = "#ffffff70";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let x = left; x <= right; x += 10)
      for (let y = top; y <= LINE; y += 5) ctx[y === top ? "moveTo" : "lineTo"](...bend(x, y));
    for (let y = top; y <= LINE; y += 10)
      for (let x = left; x <= right; x += 5) ctx[x === left ? "moveTo" : "lineTo"](...bend(x, y));
    ctx.stroke();
    limb([[left, LINE], [left, top], [right, top], [right, LINE]], 5.5, "#cbd5e1");
    limb([[left, LINE], [left, top], [right, top], [right, LINE]], 3.5, "#fff");
  }

  function drawKeeper(keeper, color) {
    const gloves = goalToScreen(keeper);
    const lean = Math.max(-1, Math.min(1, keeper.x / 75));
    const sway = keeper.x === 0 ? Math.sin(time * 5) * 2 : 0;
    const angle = lean * 1.25;
    const cx = W / 2 + keeper.x * 0.55 + sway;
    const cy = LINE - 27 - Math.abs(lean) * keeper.y * 0.18 + Math.abs(lean) * 5;
    ctx.fillStyle = "#00000033";
    ctx.beginPath();
    ctx.ellipse(cx, LINE + 1, 17 + Math.abs(lean) * 16, 3.5, 0, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    limb([[-4, 6], [-7, 16], [-7, 26]], 5, "#1f2937");
    limb([[4, 6], [7, 16], [7, 26]], 5, "#1f2937");
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-9, -15, 18, 23, 5);
    ctx.fill();
    circle(0, -22, 6.5, "#e7b994");
    ctx.fillStyle = "#3f2a1d";
    ctx.beginPath();
    ctx.arc(0, -23.5, 6.3, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    for (const side of [-1, 1]) {
      const shoulder = [cx + Math.cos(angle) * side * 8 + Math.sin(angle) * 11, cy + Math.sin(angle) * side * 8 - Math.cos(angle) * 11];
      // Hands spread while waiting and come together in a dive.
      const spread = mix(17, 6, Math.abs(lean));
      const hand = [gloves.x + sway + side * spread * Math.cos(angle), gloves.y + side * spread * Math.sin(angle)];
      limb([shoulder, hand], 4.5, color);
      circle(...hand, 5, "#fde047");
    }
  }

  /** The player taking the kick, seen from behind. run goes from 0 (waiting) to 1 (kicking). */
  function drawKicker(run, lean, color, after) {
    const x = mix(92, SPOT.x - 17, run);
    const y = mix(432, SPOT.y + 12, run);
    const size = mix(1.25, 1.08, run);
    const moving = run > 0 && run < 1;
    const stride = moving ? Math.sin(run * 16) * 8 : 0;
    const swing = run >= 1 ? 13 * Math.exp(-after * 2) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = "#00000033";
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 5, 0, 0, 7);
    ctx.fill();
    limb([[-5, -30], [-7, -15 - stride / 3], [-7, -stride]], 7, "#e7b994");
    limb([[5, -30], [8 + swing / 2, -16 + stride / 3], [8 + swing, stride - swing]], 7, "#e7b994");
    circle(-7, -Math.max(0, stride), 4, "#111827");
    circle(8 + swing, stride - swing, 4, "#111827");
    ctx.translate(0, -30);
    ctx.rotate(lean * 0.2);
    limb([[-10, -24], [-18, -10 + stride / 2]], 6, color);
    limb([[10, -24], [18, -10 - stride / 2]], 6, color);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect(-10, -6, 20, 13, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-12, -31, 24, 29, 6);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("9", 0, -17);
    circle(0, -40, 8.5, "#3f2a1d");
    ctx.restore();
  }

  function drawBall(x, y, r, turn) {
    circle(x, y, r, "#f8fafc");
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(turn);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 5;
      const d = i === 5 ? 0 : r * 0.95;
      circle(Math.cos(a) * d, Math.sin(a) * d, r * 0.33, "#1f2937");
    }
    ctx.restore();
    ctx.strokeStyle = "#33415588";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
  }

  /** Where the ball is on screen, and how big. */
  function ballAt(match) {
    const { shot, phase, timer, result } = match;
    if (!shot || (phase !== "flight" && phase !== "result" && phase !== "over")) return { ...SPOT, r: 11, turn: 0, ground: SPOT.y + 9 };
    const end = goalToScreen(shot);
    if (phase === "flight") {
      const t = ease(1 - timer / shot.time);
      return {
        x: mix(SPOT.x, end.x, t), y: mix(SPOT.y, end.y, t) - Math.sin(t * Math.PI) * 16,
        r: mix(11, 6, t), turn: t * 14, ground: mix(SPOT.y + 9, LINE, t),
      };
    }
    const t = phase === "over" ? TIMES.result : TIMES.result - timer;
    const side = Math.sign(shot.x - match.keeper.x) || 1;
    if (result === "wide" || result === "over") {
      const out = Math.min(t * 3, 1);
      return { x: end.x + (end.x - SPOT.x) * out * 0.25, y: end.y - out * 14, r: mix(6, 4, out), turn: t * 14, gone: out === 1 };
    }
    // Falls to the grass and bounces: into the net after a goal, back out after a save.
    const floor = result === "goal" ? LINE - 4 : LINE + 24;
    const fall = Math.min(1, t * 1.8);
    const hop = Math.abs(Math.sin(t * 7)) * 12 * Math.exp(-t * 3) * (fall === 1 ? 1 : 0);
    const drift = result === "goal" ? 0 : (result === "save" ? side * 45 : -Math.sign(shot.x) * 40) * Math.min(1, t);
    return { x: end.x + drift, y: mix(end.y, floor, fall * fall) - hop, r: result === "goal" ? 6 : mix(6, 7.5, fall), turn: 14 + t * 5, ground: floor + 5 };
  }

  function drawAim(aim, held) {
    const p = goalToScreen(aim);
    const inside = Math.abs(aim.x) < GOAL_W - 5 && aim.y < GOAL_H - 5;
    ctx.strokeStyle = "#ffffffb0";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(SPOT.x, SPOT.y - 12);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = inside ? "#fde047" : "#ef4444";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, spreadAfter(held) + 5, 0, 7);
    ctx.stroke();
    circle(p.x, p.y, 2.5, inside ? "#fde047" : "#ef4444");
  }

  function drawKicks(match, color) {
    const rows = [[match.you, YOU, 16], [match.cpu, color, 38]];
    ctx.fillStyle = "#020617b0";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 66, 4, 132, 47, 10);
    ctx.fill();
    // After five kicks each, show the latest round of five.
    const first = Math.max(0, Math.floor((Math.max(match.you.length, match.cpu.length) - 1) / KICKS) * KICKS);
    for (const [kicks, shirt, y] of rows) {
      ctx.fillStyle = shirt;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 57, y - 6, 12, 12, 3);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < KICKS; i++) {
        const kick = kicks[first + i];
        const x = W / 2 - 28 + i * 20;
        if (kick === undefined) {
          ctx.strokeStyle = "#94a3b8";
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, 7);
          ctx.stroke();
          continue;
        }
        circle(x, y, 7, kick ? "#16a34a" : "#dc2626");
        limb(kick ? [[x - 3, y], [x - 1, y + 2.5], [x + 3.2, y - 2.5]] : [[x - 2.5, y - 2.5], [x + 2.5, y + 2.5]], 1.8, "#fff");
        if (!kick) limb([[x + 2.5, y - 2.5], [x - 2.5, y + 2.5]], 1.8, "#fff");
      }
    }
  }

  function text(words, y, size, color, outline) {
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = outline;
    ctx.strokeText(words, W / 2, y);
    ctx.fillStyle = color;
    ctx.fillText(words, W / 2, y);
  }

  function burst(x, y, count, colors, speed) {
    for (let i = 0; i < (calm.matches ? count / 4 : count); i++) {
      const angle = between(0, Math.PI * 2);
      const v = between(0.2, 1) * speed;
      parts.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.3, life: between(0.7, 1.7),
        size: between(1.3, 3.2), color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  const PARTY = ["#2563eb", "#fde047", "#f472b6", "#4ade80", "#fff"];
  function react(event) {
    if (event.type === "kick") burst(SPOT.x, SPOT.y + 8, 10, ["#4ade80", "#166534"], 60);
    if (event.type !== "result") return;
    const { x, y } = goalToScreen(event);
    if (event.result === "goal" && event.by === "you") burst(x, y, 70, PARTY, 170);
    else if (event.result === "save") burst(x, y, 16, ["#fff", "#fde047"], 90);
    shake = event.result === "goal" ? 5 : event.result === "post" ? 4 : 2;
  }

  const celebrate = () => {
    for (let i = 0; i < 6; i++) burst(between(30, W - 30), between(60, H - 100), 30, PARTY, 190);
  };

  /** dt is 0 while paused. aim is { x, y, held } while you line up a shot, else null. */
  function draw(match, rivalColor, dt, { aim = null, caption = "", hint = "" } = {}) {
    resize();
    time += dt;
    shake = calm.matches ? 0 : Math.max(0, shake - dt * 14);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(between(-shake, shake), between(-shake, shake));

    const yours = match.turn === "you";
    const ball = ballAt(match);
    const inFront = !["goal", "wide", "over"].includes(match.result);
    const shadow = () => {
      if (!ball.ground) return;
      ctx.fillStyle = "#00000040";
      ctx.beginPath();
      ctx.ellipse(ball.x, ball.ground, ball.r, ball.r * 0.35, 0, 0, 7);
      ctx.fill();
    };
    if (!inFront && !ball.gone && match.result !== "goal") drawBall(ball.x, ball.y, ball.r, ball.turn);
    drawGoal(match);
    if (match.result === "goal") {
      shadow();
      drawBall(ball.x, ball.y, ball.r, ball.turn);
    }
    drawKeeper(match.keeper, yours ? rivalColor : YOU);
    if (aim) drawAim(aim, aim.held);

    const length = yours ? TIMES.yourRunup : TIMES.theirRunup;
    const kicked = match.phase === "flight" || match.phase === "result" || match.phase === "over";
    // They stand still first, so you can watch which way they lean.
    const progress = kicked ? 1 : match.phase === "runup" ? 1 - match.timer / length : 0;
    const run = yours ? progress : Math.max(0, (progress - 0.35) / 0.65);
    const after = match.phase === "flight" ? match.shot.time - match.timer : kicked ? 1 : 0;
    if (inFront) {
      shadow();
      drawBall(ball.x, ball.y, ball.r, ball.turn);
    }
    drawKicker(run, match.lean * Math.min(1, progress * 2), yours ? YOU : rivalColor, after);

    parts = parts.filter((p) => (p.life -= dt) > 0);
    for (const p of parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy += 130 * dt;
      ctx.globalAlpha = Math.min(1, p.life * 2);
      circle(p.x, p.y, p.size, p.color);
    }
    ctx.globalAlpha = 1;
    drawKicks(match, rivalColor);
    if (caption) text(caption, 280, 42, "#1e3a8a", "#fff");
    if (hint) text(hint, 300, 17, "#fff", "#14532d");
  }

  return { draw, react, celebrate };
}
