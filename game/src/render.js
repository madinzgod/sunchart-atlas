// Rendering for Sunchart Atlas: a bright parchment chart that inks itself in
// as you walk. Unexplored paper stays dull and hatched; explored corridors
// glow cream, walls are bold ink, and the Sun Gate burns red-gold so the way
// out is findable at a glance, even shrunk to a thumbnail.

export const VIEW = { w: 1180, h: 720, boardX: 26, boardY: 86, boardW: 778, boardH: 606, panelX: 824 };

const INK = "#1d3a4a";
const PAPER = "#f6e7c6";
const PAPER_DULL = "#e3cd9c";
const CORRIDOR = "#fff6dc";
const TEAL = "#0e7c86";
const GOLD = "#e8a020";
const RED = "#c93b2e";
const PURPLE = "#4b2a63";

export function cellSize(maze) {
  return Math.min(VIEW.boardW / maze.cols, VIEW.boardH / maze.rows);
}
export function boardOrigin(maze) {
  const cs = cellSize(maze);
  return {
    cs,
    ox: VIEW.boardX + (VIEW.boardW - cs * maze.cols) / 2,
    oy: VIEW.boardY + (VIEW.boardH - cs * maze.rows) / 2,
  };
}
export function cellCenter(maze, x, y) {
  const { cs, ox, oy } = boardOrigin(maze);
  return { px: ox + (x + 0.5) * cs, py: oy + (y + 0.5) * cs, cs };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPaper(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, "#f9edcb");
  g.addColorStop(1, "#eed9a8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // faint latitude rings, like an old atlas plate
  ctx.strokeStyle = "rgba(29,58,74,0.08)";
  ctx.lineWidth = 1.5;
  for (let r = 90; r < 760; r += 92) {
    ctx.beginPath(); ctx.arc(413, 389, r, 0, Math.PI * 2); ctx.stroke();
  }
  // compass rose in the corner of the plate
  drawCompassRose(ctx, 70, 52, 30, state.time);
}

function drawCompassRose(ctx, cx, cy, r, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 0.4) * 0.06);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.fillStyle = i % 2 === 0 ? RED : INK;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.32) * r * 0.22, Math.sin(a + 0.32) * r * 0.22);
    ctx.lineTo(Math.cos(a - 0.32) * r * 0.22, Math.sin(a - 0.32) * r * 0.22);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.fillStyle = INK;
  ctx.font = "700 34px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("SUNCHART ATLAS", 112, 50);
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillStyle = "#6b5432";
  ctx.fillText("the maze that inks itself — find the shards, open the Sun Gate", 114, 72);

  const items = [
    ["CHART", String(state.level)],
    ["TIME", formatTime(state.elapsed)],
    ["STEPS", String(state.steps)],
    ["SCORE", String(state.score)],
  ];
  let x = 560;
  for (const [label, value] of items) {
    ctx.fillStyle = "rgba(29,58,74,0.10)";
    roundRect(ctx, x, 16, 108, 54, 10); ctx.fill();
    ctx.fillStyle = "#6b5432";
    ctx.font = "700 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 54, 36);
    ctx.fillStyle = INK;
    ctx.font = "700 24px Georgia, serif";
    ctx.fillText(value, x + 54, 62);
    x += 118;
  }
  // hearts
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 1050 + i * 40, 42, 15, i < state.hearts ? RED : "rgba(29,58,74,0.22)");
  }
  ctx.textAlign = "left";
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ":" + String(s).padStart(2, "0");
}

function drawHeart(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.25, cy, cx - r * 0.7, cy - r, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r, cx + r * 1.25, cy, cx, cy + r * 0.85);
  ctx.fill();
}

function drawBoard(ctx, state) {
  const { maze } = state;
  const { cs, ox, oy } = boardOrigin(maze);
  // plate shadow + frame
  ctx.fillStyle = "rgba(29,58,74,0.18)";
  roundRect(ctx, ox - 12, oy - 8, cs * maze.cols + 24, cs * maze.rows + 24, 16); ctx.fill();
  ctx.fillStyle = PAPER_DULL;
  roundRect(ctx, ox - 14, oy - 14, cs * maze.cols + 28, cs * maze.rows + 28, 16); ctx.fill();
  ctx.strokeStyle = "#c99b4a"; ctx.lineWidth = 3;
  roundRect(ctx, ox - 14, oy - 14, cs * maze.cols + 28, cs * maze.rows + 28, 16); ctx.stroke();

  // cells: dull hatched paper until explored, then bright corridor
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    const explored = state.explored.has(cell.y * maze.cols + cell.x);
    ctx.fillStyle = explored ? CORRIDOR : PAPER_DULL;
    ctx.fillRect(px, py, cs, cs);
    if (!explored) {
      ctx.fillStyle = "rgba(107,84,50,0.20)";
      const step = Math.max(9, cs / 3);
      for (let hx = px + step / 2; hx < px + cs; hx += step) {
        for (let hy = py + step / 2; hy < py + cs; hy += step) {
          ctx.beginPath(); ctx.arc(hx, hy, 1.4, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = "rgba(14,124,134,0.07)";
      ctx.fillRect(px, py, cs, cs);
    }
  }

  // chalk trail the cartographer leaves behind
  ctx.fillStyle = "rgba(201,59,46,0.55)";
  for (const t of state.trail) {
    const c = cellCenter(maze, t.x, t.y);
    ctx.beginPath(); ctx.arc(c.px, c.py, Math.max(2.2, cs * 0.07), 0, Math.PI * 2); ctx.fill();
  }

  drawGate(ctx, state);
  for (const shard of state.shards) if (!shard.taken) drawShard(ctx, state, shard);
  drawWalls(ctx, state);
  for (const sentry of state.sentries) drawSentry(ctx, state, sentry);
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  if (state.pulse > 0) drawPulse(ctx, state);
}

function drawWalls(ctx, state) {
  const { maze } = state;
  const { cs, ox, oy } = boardOrigin(maze);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(4, cs * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    if (cell.n) { ctx.moveTo(px, py); ctx.lineTo(px + cs, py); }
    if (cell.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cs); }
    if (cell.x === maze.cols - 1 && cell.e) { ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); }
    if (cell.y === maze.rows - 1 && cell.s) { ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); }
  }
  ctx.stroke();
  // brass rivets at wall junctions
  ctx.fillStyle = GOLD;
  const r = Math.max(2, cs * 0.07);
  for (let y = 0; y <= maze.rows; y += 2) {
    for (let x = 0; x <= maze.cols; x += 2) {
      ctx.beginPath(); ctx.arc(ox + x * cs, oy + y * cs, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGate(ctx, state) {
  const { px, py, cs } = cellCenter(state.maze, state.gate.x, state.gate.y);
  const open = state.shards.every((s) => s.taken);
  const glow = 0.55 + Math.sin(state.time * 3.2) * 0.2;
  const rad = ctx.createRadialGradient(px, py, 2, px, py, cs * 1.15);
  rad.addColorStop(0, open ? `rgba(255,190,60,${glow})` : "rgba(201,59,46,0.35)");
  rad.addColorStop(1, "rgba(255,190,60,0)");
  ctx.fillStyle = rad;
  ctx.beginPath(); ctx.arc(px, py, cs * 1.15, 0, Math.PI * 2); ctx.fill();
  // sun rays
  ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2.5, cs * 0.09); ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + state.time * 0.25;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * cs * 0.34, py + Math.sin(a) * cs * 0.34);
    ctx.lineTo(px + Math.cos(a) * cs * 0.48, py + Math.sin(a) * cs * 0.48);
    ctx.stroke();
  }
  // arch
  ctx.fillStyle = open ? "#ffb63e" : RED;
  ctx.beginPath();
  ctx.arc(px, py + cs * 0.28, cs * 0.30, Math.PI, 0);
  ctx.lineTo(px + cs * 0.30, py + cs * 0.42);
  ctx.lineTo(px - cs * 0.30, py + cs * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = open ? "#fff3cf" : "#7e2118";
  ctx.beginPath();
  ctx.arc(px, py + cs * 0.28, cs * 0.19, Math.PI, 0);
  ctx.lineTo(px + cs * 0.19, py + cs * 0.42);
  ctx.lineTo(px - cs * 0.19, py + cs * 0.42);
  ctx.closePath(); ctx.fill();
  if (!open) {
    // chain + padlock: the way out is marked, but earned
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2.5, cs * 0.08);
    ctx.beginPath();
    ctx.moveTo(px - cs * 0.30, py + cs * 0.05); ctx.lineTo(px + cs * 0.30, py + cs * 0.30);
    ctx.moveTo(px + cs * 0.30, py + cs * 0.05); ctx.lineTo(px - cs * 0.30, py + cs * 0.30);
    ctx.stroke();
    ctx.fillStyle = INK;
    roundRect(ctx, px - cs * 0.11, py + cs * 0.10, cs * 0.22, cs * 0.20, 3); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(px, py + cs * 0.20, cs * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  // label on a paper pill so walls and wraiths never swallow the way out
  const label = open ? "EXIT →" : "SUN GATE";
  ctx.font = `700 ${Math.max(13, cs * 0.42)}px Georgia, serif`;
  const tw = ctx.measureText(label).width;
  const lx = Math.min(Math.max(px, VIEW.boardX + tw / 2 + 6), VIEW.boardX + VIEW.boardW - tw / 2 - 6);
  const ly = Math.max(py - cs * 0.62, VIEW.boardY + 16);
  ctx.fillStyle = open ? "#ffb63e" : "#fff3cf";
  ctx.strokeStyle = RED; ctx.lineWidth = 2;
  roundRect(ctx, lx - tw / 2 - 9, ly - 15, tw + 18, 24, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#7e2118";
  ctx.textAlign = "center";
  ctx.fillText(label, lx, ly + 3);
  ctx.textAlign = "left";
}

function drawShard(ctx, state, shard) {
  const { px, py, cs } = cellCenter(state.maze, shard.x, shard.y);
  const bob = Math.sin(state.time * 3 + shard.x * 1.7 + shard.y) * cs * 0.05;
  const r = cs * 0.26;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = "#8a5a08"; ctx.lineWidth = 2;
  roundRect(ctx, -r, -r, r * 2, r * 2, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, -r * 0.55, -r * 0.55, r * 1.1, r * 1.1, 3); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const { cs } = boardOrigin(state.maze);
  const blink = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.translate(p.px, p.py);
  // soft shadow
  ctx.fillStyle = "rgba(29,58,74,0.25)";
  ctx.beginPath(); ctx.ellipse(0, cs * 0.34, cs * 0.30, cs * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // teal cloak
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(0, -cs * 0.30);
  ctx.quadraticCurveTo(cs * 0.34, -cs * 0.05, cs * 0.30, cs * 0.36);
  ctx.quadraticCurveTo(0, cs * 0.46, -cs * 0.30, cs * 0.36);
  ctx.quadraticCurveTo(-cs * 0.34, -cs * 0.05, 0, -cs * 0.30);
  ctx.fill();
  ctx.strokeStyle = "#084e55"; ctx.lineWidth = 2; ctx.stroke();
  // face + explorer hat
  ctx.fillStyle = "#f2c894";
  ctx.beginPath(); ctx.arc(0, -cs * 0.16, cs * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b5762a";
  ctx.beginPath(); ctx.ellipse(0, -cs * 0.28, cs * 0.34, cs * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -cs * 0.30, cs * 0.19, Math.PI, 0); ctx.fill();
  ctx.fillStyle = RED;
  ctx.fillRect(-cs * 0.19, -cs * 0.335, cs * 0.38, cs * 0.07);
  // eyes look toward travel
  const ex = p.faceX * cs * 0.05, ey = p.faceY * cs * 0.04;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-cs * 0.07 + ex, -cs * 0.14 + ey, cs * 0.028, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.07 + ex, -cs * 0.14 + ey, cs * 0.028, 0, Math.PI * 2); ctx.fill();
  // brass compass in hand
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cs * 0.30, cs * 0.16, cs * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cs * 0.30, cs * 0.16);
  ctx.lineTo(cs * 0.30 + p.faceX * cs * 0.09, cs * 0.16 + p.faceY * cs * 0.09 - cs * 0.03);
  ctx.stroke();
  ctx.restore();
}

function drawSentry(ctx, state, sentry) {
  const { cs } = boardOrigin(state.maze);
  const wob = Math.sin(state.time * 5 + sentry.phase) * cs * 0.04;
  ctx.save();
  ctx.translate(sentry.px, sentry.py + wob);
  ctx.fillStyle = "rgba(29,58,74,0.22)";
  ctx.beginPath(); ctx.ellipse(0, cs * 0.34, cs * 0.28, cs * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // ink wraith body with a tattered hem
  ctx.fillStyle = PURPLE;
  ctx.beginPath();
  ctx.arc(0, -cs * 0.08, cs * 0.30, Math.PI, 0);
  const hem = 5;
  for (let i = 0; i <= hem; i++) {
    const hx = cs * 0.30 - (i / hem) * cs * 0.60;
    const hy = cs * 0.34 + (i % 2 === 0 ? 0 : -cs * 0.12);
    ctx.lineTo(hx, hy);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#2c173e"; ctx.lineWidth = 2; ctx.stroke();
  // burning eyes
  const look = sentry.alert ? RED : "#ffb63e";
  ctx.fillStyle = look;
  ctx.beginPath(); ctx.arc(-cs * 0.11, -cs * 0.12, cs * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.11, -cs * 0.12, cs * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-cs * 0.11, -cs * 0.12, cs * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.11, -cs * 0.12, cs * 0.025, 0, Math.PI * 2); ctx.fill();
  if (sentry.alert) {
    ctx.fillStyle = RED;
    ctx.font = `700 ${Math.max(14, cs * 0.5)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -cs * 0.48);
    ctx.textAlign = "left";
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPulse(ctx, state) {
  const p = state.player;
  const t = 1 - state.pulse / 1.6;
  ctx.strokeStyle = `rgba(201,59,46,${0.75 * (1 - t)})`;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.px, p.py, 30 + t * 340, 0, Math.PI * 2); ctx.stroke();
  // arrow toward the Sun Gate while the pulse lasts
  const g = cellCenter(state.maze, state.gate.x, state.gate.y);
  const a = Math.atan2(g.py - p.py, g.px - p.px);
  ctx.save();
  ctx.translate(p.px + Math.cos(a) * 58, p.py + Math.sin(a) * 58);
  ctx.rotate(a);
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, state) {
  const x = VIEW.panelX, w = VIEW.w - x - 22;
  ctx.fillStyle = "rgba(29,58,74,0.92)";
  roundRect(ctx, x, 86, w, 606, 16); ctx.fill();
  ctx.strokeStyle = "#c99b4a"; ctx.lineWidth = 3;
  roundRect(ctx, x, 86, w, 606, 16); ctx.stroke();

  ctx.fillStyle = "#f3e5c3";
  ctx.font = "700 21px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("CHART MAP", x + w / 2, 122);
  ctx.font = "italic 14px Georgia, serif";
  ctx.fillStyle = "#cdbb8d";
  const pct = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.fillText("inked " + pct + "% of this chart", x + w / 2, 144);
  drawMinimap(ctx, state, x + 24, 158, w - 48);

  // shards row
  let sy = 438;
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "700 17px Georgia, serif";
  ctx.fillText("SUN SHARDS", x + w / 2, sy);
  const total = state.shards.length;
  const got = state.shards.filter((s) => s.taken).length;
  for (let i = 0; i < total; i++) {
    const cx = x + w / 2 + (i - (total - 1) / 2) * 52;
    ctx.save();
    ctx.translate(cx, sy + 34);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < got ? GOLD : "rgba(243,229,195,0.18)";
    ctx.strokeStyle = i < got ? "#8a5a08" : "rgba(243,229,195,0.4)";
    ctx.lineWidth = 2;
    roundRect(ctx, -14, -14, 28, 28, 4); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillStyle = got === total ? "#ffd76a" : "#cdbb8d";
  ctx.fillText(got === total ? "The Sun Gate stands open — run!" : "the gate opens when all shards shine", x + w / 2, sy + 82);

  // dash meter + legend
  const dy = sy + 104;
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "700 14px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("DASH", x + 26, dy);
  ctx.fillStyle = "rgba(243,229,195,0.18)";
  roundRect(ctx, x + 86, dy - 13, w - 112, 15, 7); ctx.fill();
  ctx.fillStyle = TEAL;
  roundRect(ctx, x + 86, dy - 13, Math.max(0, (w - 112) * state.dashCharge), 15, 7); ctx.fill();

  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#e8d9b0";
  const lines = [
    "WASD / arrows — walk the chart",
    "Click — chart a path there",
    "Space — dash past a wraith",
    "E — compass pulse to the gate",
    "Ink wraiths cost a heart + 8s",
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 26, dy + 34 + i * 22));
  ctx.textAlign = "left";
}

function drawMinimap(ctx, state, x, y, w) {
  const { maze } = state;
  const cs = Math.min(w / maze.cols, 262 / maze.rows);
  const ox = x + (w - cs * maze.cols) / 2;
  ctx.fillStyle = "#10242f";
  roundRect(ctx, ox - 8, y - 8, cs * maze.cols + 16, cs * maze.rows + 16, 10); ctx.fill();
  for (const cell of maze.cells) {
    const explored = state.explored.has(cell.y * maze.cols + cell.x);
    ctx.fillStyle = explored ? "#f6e7c6" : "rgba(243,229,195,0.13)";
    ctx.fillRect(ox + cell.x * cs + 0.5, y + cell.y * cs + 0.5, cs - 1, cs - 1);
  }
  // gate + shards once inked (or while a compass pulse burns)
  const gateSeen = state.explored.has(state.gate.y * maze.cols + state.gate.x) || state.pulse > 0;
  if (gateSeen) {
    ctx.fillStyle = RED;
    const gx = ox + (state.gate.x + 0.5) * cs, gy = y + (state.gate.y + 0.5) * cs;
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(4, cs * 0.42), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(2, cs * 0.2), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = GOLD;
  for (const s of state.shards) {
    if (s.taken || !state.explored.has(s.y * maze.cols + s.x)) continue;
    ctx.beginPath();
    ctx.arc(ox + (s.x + 0.5) * cs, y + (s.y + 0.5) * cs, Math.max(3, cs * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // player dot with white ring
  const pc = state.playerCell;
  ctx.fillStyle = TEAL;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (pc.x + 0.5) * cs, y + (pc.y + 0.5) * cs, Math.max(4.5, cs * 0.44), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
}

function drawOverlay(ctx, state) {
  if (state.mode === "play") return;
  ctx.fillStyle = "rgba(13,33,44,0.62)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  ctx.fillStyle = PAPER;
  roundRect(ctx, cx - 330, 168, 660, 384, 20); ctx.fill();
  ctx.strokeStyle = "#c99b4a"; ctx.lineWidth = 4;
  roundRect(ctx, cx - 330, 168, 660, 384, 20); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = INK;

  if (state.mode === "title") {
    drawCompassRose(ctx, cx, 248, 44, state.time);
    ctx.font = "700 52px Georgia, serif";
    ctx.fillText("SUNCHART ATLAS", cx, 348);
    ctx.font = "italic 20px Georgia, serif";
    ctx.fillStyle = "#6b5432";
    ctx.fillText("Every step inks the map. Gather the sun shards,", cx, 390);
    ctx.fillText("open the Sun Gate, and outrun the ink wraiths.", cx, 418);
    ctx.font = "700 22px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Press Enter or click to begin charting", cx, 478);
    ctx.font = "16px Georgia, serif";
    ctx.fillStyle = INK;
    ctx.fillText("WASD / arrows walk · click charts a path · Space dash · E compass", cx, 514);
  } else if (state.mode === "clear") {
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText("CHART " + state.level + " COMPLETE!", cx, 268);
    ctx.font = "22px Georgia, serif";
    const r = state.lastRun;
    ctx.fillText("Time " + formatTime(r.time) + "   ·   Steps " + r.steps + "   ·   Map inked " + r.pct + "%", cx, 326);
    ctx.fillText("Shard bonus +" + r.bonus + "   ·   Score " + state.score, cx, 364);
    // stars for speed
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, cx + (i - 1) * 74, 428, 30, i < r.stars ? GOLD : "rgba(29,58,74,0.18)");
    }
    ctx.font = "700 22px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Press Enter for chart " + (state.level + 1) + " — bigger, darker, more wraiths", cx, 508);
  } else if (state.mode === "over") {
    ctx.font = "700 48px Georgia, serif";
    ctx.fillText("THE INK TAKES YOU", cx, 272);
    ctx.font = "22px Georgia, serif";
    ctx.fillText("You charted to level " + state.level + " with score " + state.score + ".", cx, 330);
    ctx.fillText("Best score on this desk: " + state.best, cx, 366);
    ctx.font = "700 22px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Press Enter to unroll a fresh atlas", cx, 446);
  }
  ctx.textAlign = "left";
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

export function render(ctx, state) {
  drawPaper(ctx, state);
  drawHud(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  drawOverlay(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(201,59,46,${Math.min(0.35, state.flash)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}
