// Draws the rink, skaters, puck and effects. Reads the match but never changes it.
import { CORNER, GOAL, H, PUCK, SKATER, W } from "./logic.js";

export const MARGIN = 22; // Space above and below the rink for the nets.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const between = (min, max) => min + Math.random() * (max - min);

export function createView(canvas) {
  const ctx = canvas.getContext("2d");
  const ice = document.createElement("canvas");
  let scale = 1;
  let shake = 0;
  let parts = [];
  let trail = [];
  const angles = { you: -Math.PI / 2, cpu: Math.PI / 2 };
  const flakes = Array.from({ length: 34 }, () => ({
    x: between(0, W), y: between(-MARGIN, H + MARGIN), size: between(0.7, 2), speed: between(12, 34),
  }));

  function net(g, top) {
    const y = top ? 0 : H;
    const depth = top ? -16 : 16;
    const outline = new Path2D();
    outline.roundRect(W / 2 - GOAL, Math.min(y, y + depth), GOAL * 2, 16, top ? [8, 8, 0, 0] : [0, 0, 8, 8]);
    g.fillStyle = "#e2e8f0";
    g.fill(outline);
    g.save();
    g.clip(outline);
    g.strokeStyle = "#94a3b8";
    g.lineWidth = 0.7;
    g.beginPath();
    for (let x = -20; x < GOAL * 2 + 20; x += 7) {
      g.moveTo(W / 2 - GOAL + x, y);
      g.lineTo(W / 2 - GOAL + x + 16, y + depth);
      g.moveTo(W / 2 - GOAL + x + 16, y);
      g.lineTo(W / 2 - GOAL + x, y + depth);
    }
    g.stroke();
    g.restore();
    g.strokeStyle = "#dc2626";
    g.lineWidth = 3;
    g.stroke(outline);
  }

  /** The parts that never change are painted once, whenever the size changes. */
  function paintIce() {
    ice.width = canvas.width;
    ice.height = canvas.height;
    const g = ice.getContext("2d");
    g.scale(scale, scale);
    g.translate(0, MARGIN);
    g.fillStyle = "#1e3a5f";
    g.fillRect(0, -MARGIN, W, H + 2 * MARGIN);
    net(g, true);
    net(g, false);
    g.save();
    g.beginPath();
    g.roundRect(0, 0, W, H, CORNER);
    g.clip();
    const shade = g.createLinearGradient(0, 0, W, H);
    shade.addColorStop(0, "#f8fcff");
    shade.addColorStop(0.5, "#e3f1fc");
    shade.addColorStop(1, "#f4faff");
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    // Skate scratches.
    g.lineWidth = 0.6;
    for (let i = 0; i < 90; i++) {
      const [x, y] = [between(0, W), between(0, H)];
      g.strokeStyle = `rgba(120, 160, 200, ${between(0.08, 0.28)})`;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + between(-30, 30), y + between(-30, 30), x + between(-55, 55), y + between(-55, 55));
      g.stroke();
    }
    const line = (y, width, color) => {
      g.fillStyle = color;
      g.fillRect(0, y - width / 2, W, width);
    };
    line(H / 2, 5, "#ef444499");
    line(H * 0.33, 4, "#3b82f688");
    line(H * 0.67, 4, "#3b82f688");
    line(1.5, 3, "#ef444499");
    line(H - 1.5, 3, "#ef444499");
    g.strokeStyle = "#3b82f688";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(W / 2, H / 2, 46, 0, 7);
    g.stroke();
    for (const y of [0, H]) {
      g.beginPath();
      g.arc(W / 2, y, GOAL + 6, 0, 7);
      g.fillStyle = "#60a5fa33";
      g.fill();
      g.strokeStyle = "#ef444477";
      g.stroke();
    }
    // Snow heaped along the boards.
    g.strokeStyle = "#ffffff";
    g.lineWidth = 9;
    g.beginPath();
    g.roundRect(0, 0, W, H, CORNER);
    g.stroke();
    g.restore();
    // Leave the goal mouths open.
    for (const y of [0, H]) {
      g.fillStyle = "#e3f1fc";
      g.fillRect(W / 2 - GOAL + 1, y - 5, GOAL * 2 - 2, 10);
      g.fillStyle = "#dc2626";
      for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(W / 2 + side * GOAL, y, 3.6, 0, 7);
        g.fill();
      }
    }
  }

  function resize() {
    const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (!width || canvas.width === width) return;
    scale = width / W;
    canvas.width = width;
    canvas.height = Math.round((H + 2 * MARGIN) * scale);
    paintIce();
  }

  function burst(x, y, count, colors, speed, life) {
    for (let i = 0; i < (calm.matches ? count / 4 : count); i++) {
      const angle = between(0, Math.PI * 2);
      const v = between(0.2, 1) * speed;
      parts.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: between(0.5, 1) * life, size: between(1.2, 3.4), color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  function react(event) {
    if (event.type === "hit") {
      burst(event.x, event.y, event.power / 40, ["#fff", "#bfdbfe", "#dbeafe"], 60 + event.power / 5, 0.5);
      if (event.power > 450) shake = Math.max(shake, 3);
    } else if (event.type === "wall") {
      burst(event.x, event.y, event.power / 50, ["#fff", "#cbd5e1"], 50 + event.power / 8, 0.4);
    } else if (event.type === "goal") {
      shake = 9;
      const colors = event.scorer === "you" ? ["#2563eb", "#fde047", "#fff", "#38bdf8"] : ["#fff", "#cbd5e1"];
      burst(event.x, event.y, 90, colors, 260, 1.4);
    }
  }

  const celebrate = () => {
    for (let i = 0; i < 6; i++) burst(between(40, W - 40), between(60, H - 60), 30, ["#2563eb", "#fde047", "#f472b6", "#4ade80"], 200, 1.8);
  };

  function drawSkater(body, puck, color, key, dt) {
    let turn = Math.atan2(puck.y - body.y, puck.x - body.x) - angles[key];
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    angles[key] += turn * Math.min(1, dt * 12);
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.fillStyle = "#0f274433";
    ctx.beginPath();
    ctx.ellipse(3, 6, SKATER, SKATER * 0.9, 0, 0, 7);
    ctx.fill();
    ctx.rotate(angles[key]);
    ctx.lineCap = "round";
    // Skates, stick, body, gloves, helmet.
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-15, -9);
    ctx.lineTo(4, -9);
    ctx.moveTo(-15, 9);
    ctx.lineTo(4, 9);
    ctx.stroke();
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-4, 17);
    ctx.lineTo(19, 5);
    ctx.stroke();
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(19, 6);
    ctx.lineTo(20.5, -7);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 11.5, 19, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1f2937";
    for (const [x, y] of [[8, 11], [9, -11]]) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 7.4, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#ffffffaa";
    ctx.beginPath();
    ctx.ellipse(4, 0, 2.2, 5, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  function drawPuck(puck, visible) {
    const speed = Math.hypot(puck.vx, puck.vy);
    trail.push({ x: puck.x, y: puck.y });
    if (trail.length > 10 || !visible) trail.shift();
    if (!visible) return;
    if (speed > 260)
      trail.forEach((p, i) => {
        ctx.fillStyle = `rgba(59, 130, 246, ${(i / trail.length) * 0.22})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PUCK * (0.4 + (0.5 * i) / trail.length), 0, 7);
        ctx.fill();
      });
    const disc = (y, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(puck.x, puck.y + y, r, 0, 7);
      ctx.fill();
    };
    disc(3, PUCK, "#0f274444");
    disc(1, PUCK, "#020617");
    disc(-1, PUCK - 1, "#334155");
    disc(-1, PUCK - 4, "#1e293b");
  }

  function message(text) {
    ctx.font = "800 40px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#fff";
    ctx.strokeText(text, W / 2, H / 2);
    ctx.fillStyle = "#1e3a8a";
    ctx.fillText(text, W / 2, H / 2);
  }

  /** dt is 0 while paused, so nothing moves. */
  function draw(match, rivalColor, dt, text = "") {
    resize();
    shake = calm.matches ? 0 : Math.max(0, shake - dt * 22);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(ice, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(between(-shake, shake), MARGIN + between(-shake, shake));
    if (shake) ctx.drawImage(ice, 0, -MARGIN, W, H + 2 * MARGIN);

    drawPuck(match.puck, match.phase === "play" || match.phase === "faceoff");
    drawSkater(match.cpu, match.puck, rivalColor, "cpu", dt);
    drawSkater(match.you, match.puck, "#2563eb", "you", dt);

    parts = parts.filter((p) => (p.life -= dt) > 0);
    const drag = Math.exp(-3 * dt);
    for (const p of parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#fff";
    for (const f of flakes) {
      if (!calm.matches) f.y += f.speed * dt;
      if (f.y > H + MARGIN) [f.x, f.y] = [between(0, W), -MARGIN];
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(f.y / 30) * 6, f.y, f.size, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (text) message(text);
  }

  return { draw, react, celebrate };
}
