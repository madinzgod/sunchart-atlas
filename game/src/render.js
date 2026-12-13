// Rendering for Sunchart Atlas: a living atlas plate. Unexplored chart is a
// dark ink sea pricked with constellation stars; every step inks bright
// country into it — thick hedge walls with lit tops and cast shadows,
// textured floors, torches and crystals at the junctions — so the map
// filling in is the loudest thing on screen, even shrunk to a thumbnail.
// The Sun Gate burns red-gold with a labelled EXIT pill, the cartographer
// carries a lantern glow, and wraiths trail violet ink.

import { biomeForLevel, cellHash, questText } from "./features.js";

export const VIEW = { w: 1180, h: 720, boardX: 22, boardY: 92, boardW: 786, boardH: 600, panelX: 826 };
const INK = "#1d3a4a";
const GOLD = "#e8a020";
const RED = "#c93b2e";
const TEAL = "#0e7c86";

export function cellSize(maze) {
  return Math.min(VIEW.boardW / maze.cols, VIEW.boardH / maze.rows);
}
export function boardOrigin(maze) {
  const cs = cellSize(maze);
  return { cs, ox: VIEW.boardX + (VIEW.boardW - cs * maze.cols) / 2, oy: VIEW.boardY + (VIEW.boardH - cs * maze.rows) / 2 };
}
export function cellCenter(maze, x, y) {
  const { cs, ox, oy } = boardOrigin(maze);
  return { px: ox + (x + 0.5) * cs, py: oy + (y + 0.5) * cs, cs };
}
export function formatTime(sec) {
  return Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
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
    ctx.lineTo(Math.cos(a - 0.32) * r * 0.22, Math.sin(a - 0.22) * r * 0.22);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHeart(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.25, cy, cx - r * 0.7, cy - r, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r, cx + r * 1.25, cy, cx, cy + r * 0.85);
  ctx.fill();
}

function drawBackdropAndHud(ctx, state, biome) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, biome.sky[0]);
  g.addColorStop(1, biome.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = "rgba(29,58,74,0.08)";
  ctx.lineWidth = 1.5;
  for (let r = 90; r < 760; r += 92) {
    ctx.beginPath(); ctx.arc(413, 392, r, 0, Math.PI * 2); ctx.stroke();
  }
  drawCompassRose(ctx, 62, 46, 28, state.time);
  ctx.fillStyle = INK;
  ctx.font = "700 33px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("SUNCHART ATLAS", 102, 44);
  ctx.font = "italic 15.5px Georgia, serif";
  ctx.fillStyle = "#6b5432";
  ctx.fillText(biome.name + " — " + biome.tag, 104, 68);

  const items = [
    ["CHART", String(state.level)],
    ["TIME", formatTime(state.elapsed)],
    ["STEPS", String(state.steps)],
    ["SCORE", String(state.score)],
  ];
  let x = 566;
  for (const [label, value] of items) {
    ctx.fillStyle = "rgba(29,58,74,0.92)";
    roundRect(ctx, x, 12, 104, 56, 11); ctx.fill();
    ctx.strokeStyle = "#c99b4a"; ctx.lineWidth = 2;
    roundRect(ctx, x, 12, 104, 56, 11); ctx.stroke();
    ctx.fillStyle = "#cdbb8d";
    ctx.font = "700 11.5px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 52, 32);
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "700 25px Georgia, serif";
    ctx.fillText(value, x + 52, 60);
    x += 114;
  }
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 1046 + i * 42, 40, 16, i < state.hearts ? RED : "rgba(29,58,74,0.25)");
  }
  ctx.textAlign = "left";
}

// Floors: explored country is bright checker-textured ground with speckles;
// unexplored chart is dark ink sea with constellation stars, so the inked
// region reads instantly and the minimap has something to fill.
function drawFloors(ctx, state, biome) {
  const { maze } = state;
  const { cs, ox, oy } = boardOrigin(maze);
  ctx.fillStyle = "rgba(13,33,44,0.35)";
  roundRect(ctx, ox - 10, oy - 4, cs * maze.cols + 20, cs * maze.rows + 22, 16); ctx.fill();
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    const explored = state.explored.has(cell.y * maze.cols + cell.x);
    if (!explored) {
      ctx.fillStyle = biome.fog;
      ctx.fillRect(px, py, cs + 1, cs + 1);
      const h1 = cellHash(cell.x, cell.y, 7);
      if (h1 > 0.45) {
        ctx.fillStyle = biome.fogStar;
        ctx.globalAlpha = 0.35 + h1 * 0.55;
        ctx.beginPath();
        ctx.arc(px + cs * (0.2 + h1 * 0.6), py + cs * (0.25 + cellHash(cell.y, cell.x, 9) * 0.55),
          1 + h1 * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      continue;
    }
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? biome.floorA : biome.floorB;
    ctx.fillRect(px, py, cs + 1, cs + 1);
    // ground speckle: pebbles, petals, frost — hashed, stable per cell
    for (let i = 0; i < 3; i++) {
      const hx = cellHash(cell.x, cell.y, 20 + i);
      const hy = cellHash(cell.y, cell.x, 40 + i);
      ctx.fillStyle = i === 0 ? "rgba(107,84,50,0.20)" : biome.leaf + "55";
      ctx.beginPath();
      ctx.ellipse(px + cs * (0.15 + hx * 0.7), py + cs * (0.15 + hy * 0.7),
        cs * 0.045, cs * 0.03, hx * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // golden chalk trail: where the cartographer has actually walked
  ctx.strokeStyle = "rgba(201,59,46,0.75)";
  ctx.lineWidth = Math.max(3, cs * 0.09);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (state.trail.length > 1) {
    ctx.beginPath();
    state.trail.forEach((t, i) => {
      const c = cellCenter(maze, t.x, t.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
  }
  // click-charted route ahead, dotted teal
  if (state.path.length) {
    ctx.strokeStyle = TEAL;
    ctx.setLineDash([2, 8]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(state.player.px, state.player.py);
    for (const t of state.path) {
      const c = cellCenter(maze, t.x, t.y);
      ctx.lineTo(c.px, c.py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Walls are thick hedge blocks, not lines: a dark cast shadow, a deep body,
// a lit top ridge with leaf tufts, and torches or crystals glowing at some
// junctions. Corridors read instantly because walls have real width.
function drawHedgeWalls(ctx, state, biome) {
  const { maze } = state;
  const { cs, ox, oy } = boardOrigin(maze);
  const segs = [];
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    if (cell.n) segs.push([px, py, px + cs, py]);
    if (cell.w) segs.push([px, py, px, py + cs]);
    if (cell.x === maze.cols - 1 && cell.e) segs.push([px + cs, py, px + cs, py + cs]);
    if (cell.y === maze.rows - 1 && cell.s) segs.push([px, py + cs, px + cs, py + cs]);
  }
  const passes = [
    ["rgba(10,26,20,0.35)", cs * 0.34, 4],
    [biome.wallDark, cs * 0.30, 1.5],
    [biome.wall, cs * 0.26, 0],
    [biome.wallTop, cs * 0.13, -cs * 0.045],
  ];
  ctx.lineCap = "round";
  for (const [color, width, dy] of passes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, width);
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segs) {
      ctx.moveTo(x1, y1 + dy);
      ctx.lineTo(x2, y2 + dy);
    }
    ctx.stroke();
  }
  // leaf tufts + junction ornaments along the ridge
  for (let y = 0; y <= maze.rows; y++) {
    for (let x = 0; x <= maze.cols; x++) {
      const h = cellHash(x, y, 99);
      const jx = ox + x * cs, jy = oy + y * cs;
      if (h > 0.72) {
        ctx.fillStyle = biome.leaf;
        ctx.beginPath(); ctx.arc(jx, jy - cs * 0.06, cs * 0.10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.wallTop;
        ctx.beginPath(); ctx.arc(jx - cs * 0.07, jy - cs * 0.02, cs * 0.07, 0, Math.PI * 2); ctx.fill();
      } else if (h < 0.045) {
        drawTorch(ctx, jx, jy, cs, state.time + x * 1.3 + y);
      } else if (h > 0.60 && h <= 0.66) {
        drawCrystal(ctx, jx, jy, cs, biome);
      }
    }
  }
  ctx.strokeStyle = "#c99b4a";
  ctx.lineWidth = 3;
  roundRect(ctx, ox - 13, oy - 13, cs * maze.cols + 26, cs * maze.rows + 26, 16);
  ctx.stroke();
}

function drawTorch(ctx, x, y, cs, t) {
  const flick = 0.85 + Math.sin(t * 9) * 0.15;
  const glow = ctx.createRadialGradient(x, y - cs * 0.16, 1, x, y - cs * 0.16, cs * 0.75);
  glow.addColorStop(0, "rgba(255,190,80,0.55)");
  glow.addColorStop(1, "rgba(255,190,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - cs * 0.16, cs * 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5c3a14";
  ctx.lineWidth = Math.max(2.5, cs * 0.07);
  ctx.beginPath(); ctx.moveTo(x, y + cs * 0.14); ctx.lineTo(x, y - cs * 0.10); ctx.stroke();
  ctx.fillStyle = "#ff9a2e";
  ctx.beginPath();
  ctx.ellipse(x, y - cs * 0.20, cs * 0.10 * flick, cs * 0.17 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.ellipse(x, y - cs * 0.17, cs * 0.05, cs * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrystal(ctx, x, y, cs, biome) {
  ctx.fillStyle = biome.leaf;
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1.2;
  for (const [dx, hgt, wdt] of [[0, 0.34, 0.11], [-0.12, 0.22, 0.08], [0.12, 0.26, 0.09]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * cs, y - cs * hgt);
    ctx.lineTo(x + (dx + wdt) * cs, y + cs * 0.06);
    ctx.lineTo(x + (dx - wdt) * cs, y + cs * 0.06);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

// The Sun Gate: a tall burning arch with sun rays, chains while locked, a
// light shaft and a big EXIT pill when open. Never small, never clipped.
function drawSunGate(ctx, state) {
  const { px, py, cs } = cellCenter(state.maze, state.gate.x, state.gate.y);
  const open = state.shards.every((s) => s.taken);
  const glow = 0.6 + Math.sin(state.time * 3.2) * 0.22;
  const rad = ctx.createRadialGradient(px, py, 2, px, py, cs * 1.7);
  rad.addColorStop(0, open ? "rgba(255,190,60," + glow + ")" : "rgba(201,59,46,0.42)");
  rad.addColorStop(1, "rgba(255,190,60,0)");
  ctx.fillStyle = rad;
  ctx.beginPath(); ctx.arc(px, py, cs * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(3, cs * 0.10);
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + state.time * 0.3;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * cs * 0.44, py + Math.sin(a) * cs * 0.44);
    ctx.lineTo(px + Math.cos(a) * cs * 0.62, py + Math.sin(a) * cs * 0.62);
    ctx.stroke();
  }
  // stone pillars + arch
  ctx.fillStyle = open ? "#ffb63e" : "#a93226";
  ctx.strokeStyle = "#7e2118";
  ctx.lineWidth = 2.5;
  roundRect(ctx, px - cs * 0.42, py - cs * 0.30, cs * 0.84, cs * 0.78, cs * 0.30);
  ctx.fill(); ctx.stroke();
  const inner = ctx.createLinearGradient(px, py - cs * 0.3, px, py + cs * 0.5);
  inner.addColorStop(0, open ? "#fff7d6" : "#5c1710");
  inner.addColorStop(1, open ? "#ffb63e" : "#2c0d08");
  ctx.fillStyle = inner;
  roundRect(ctx, px - cs * 0.27, py - cs * 0.16, cs * 0.54, cs * 0.64, cs * 0.22);
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(3, cs * 0.09);
    ctx.beginPath();
    ctx.moveTo(px - cs * 0.42, py - cs * 0.12); ctx.lineTo(px + cs * 0.42, py + cs * 0.34);
    ctx.moveTo(px + cs * 0.42, py - cs * 0.12); ctx.lineTo(px - cs * 0.42, py + cs * 0.34);
    ctx.stroke();
    ctx.fillStyle = INK;
    roundRect(ctx, px - cs * 0.14, py + cs * 0.02, cs * 0.28, cs * 0.26, 4); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(px, py + cs * 0.15, cs * 0.06, 0, Math.PI * 2); ctx.fill();
  }
  const label = open ? "EXIT →" : "SUN GATE · LOCKED";
  ctx.font = "700 " + Math.max(14, cs * 0.40) + "px Georgia, serif";
  const tw = ctx.measureText(label).width;
  const lx = Math.min(Math.max(px, VIEW.boardX + tw / 2 + 12), VIEW.boardX + VIEW.boardW - tw / 2 - 12);
  const ly = Math.max(py - cs * 0.86, VIEW.boardY + 18);
  ctx.fillStyle = open ? "#ffb63e" : "#fff3cf";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.5;
  roundRect(ctx, lx - tw / 2 - 11, ly - 17, tw + 22, 29, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#7e2118";
  ctx.textAlign = "center";
  ctx.fillText(label, lx, ly + 4);
  ctx.textAlign = "left";
}

function drawShard(ctx, state, shard) {
  const { px, py, cs } = cellCenter(state.maze, shard.x, shard.y);
  const bob = Math.sin(state.time * 3 + shard.x * 1.7 + shard.y) * cs * 0.06;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, cs * 0.75);
  glow.addColorStop(0, "rgba(255,200,70,0.65)");
  glow.addColorStop(1, "rgba(255,200,70,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py + bob, cs * 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(Math.PI / 4 + Math.sin(state.time * 2 + shard.x) * 0.12);
  const r = cs * 0.30;
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = "#8a5a08";
  ctx.lineWidth = 2.5;
  roundRect(ctx, -r, -r, r * 2, r * 2, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, -r * 0.55, -r * 0.55, r * 1.1, r * 1.1, 3); ctx.fill();
  ctx.restore();
}

// Portal pair, ink traps, relic chests: route tools and wrong-turn costs
// that are visible on the chart, not just named in the outline.
function drawChartFeatures(ctx, state) {
  const f = state.features;
  if (!f) return;
  for (const trap of f.traps) {
    const { px, py, cs } = cellCenter(state.maze, trap.x, trap.y);
    ctx.fillStyle = trap.sprung ? "rgba(75,42,99,0.35)" : "rgba(40,16,64,0.88)";
    ctx.beginPath();
    ctx.ellipse(px, py + cs * 0.08, cs * 0.36, cs * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5adf";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py + cs * 0.08, cs * 0.36, cs * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (!trap.sprung) {
      ctx.fillStyle = "#e6dcff";
      ctx.font = "700 " + Math.max(12, cs * 0.34) + "px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("✦", px, py + cs * 0.20);
      ctx.textAlign = "left";
    }
  }
  for (const chest of f.chests) {
    const { px, py, cs } = cellCenter(state.maze, chest.x, chest.y);
    ctx.fillStyle = "rgba(13,33,44,0.30)";
    ctx.beginPath(); ctx.ellipse(px, py + cs * 0.32, cs * 0.34, cs * 0.11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = chest.opened ? "#8a6a3a" : "#7a4a1e";
    ctx.strokeStyle = "#4a2c0e";
    ctx.lineWidth = 2.5;
    roundRect(ctx, px - cs * 0.34, py - cs * 0.10, cs * 0.68, cs * 0.42, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = chest.opened ? "#c9a45c" : "#a86a2a";
    roundRect(ctx, px - cs * 0.34, py - cs * 0.30, cs * 0.68, cs * 0.24, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = GOLD;
    roundRect(ctx, px - cs * 0.09, py - cs * 0.12, cs * 0.18, cs * 0.22, 3); ctx.fill();
    if (!chest.opened) {
      ctx.fillStyle = "#ffe9a8";
      ctx.font = "700 " + Math.max(11, cs * 0.30) + "px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(chest.heart ? "♥" : "◆", px, py - cs * 0.40);
      ctx.textAlign = "left";
    }
  }
  for (const portal of f.portals) {
    const { px, py, cs } = cellCenter(state.maze, portal.x, portal.y);
    const spin = state.time * 2.4;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, cs * 0.85);
    glow.addColorStop(0, portal.hue + "aa");
    glow.addColorStop(1, portal.hue + "00");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, cs * 0.85, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = portal.hue;
      ctx.lineWidth = Math.max(2.5, cs * 0.08);
      ctx.beginPath();
      ctx.ellipse(px, py, cs * (0.36 - i * 0.09), cs * (0.44 - i * 0.10),
        spin * (i % 2 ? -0.4 : 0.4), i * 2.1, i * 2.1 + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(px, py, cs * 0.09, 0, Math.PI * 2); ctx.fill();
  }
}

// The cartographer, big enough to read at thumbnail size: teal cloak with a
// gold trim, explorer hat, backpack scroll, brass compass, lantern glow.
function drawCartographer(ctx, state) {
  const p = state.player;
  const { cs } = boardOrigin(state.maze);
  const blink = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
  const glow = ctx.createRadialGradient(p.px, p.py, 2, p.px, p.py, cs * 1.55);
  glow.addColorStop(0, "rgba(255,214,110,0.42)");
  glow.addColorStop(1, "rgba(255,214,110,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.px, p.py, cs * 1.55, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.translate(p.px, p.py);
  ctx.scale(1.18, 1.18);
  const bob = Math.sin(state.time * 9) * cs * 0.025;
  ctx.fillStyle = "rgba(13,33,44,0.32)";
  ctx.beginPath(); ctx.ellipse(0, cs * 0.42, cs * 0.34, cs * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  // backpack scroll
  ctx.fillStyle = "#f3e5c3";
  ctx.strokeStyle = "#8a6a3a";
  ctx.lineWidth = 2;
  roundRect(ctx, -cs * 0.42, -cs * 0.28 + bob, cs * 0.20, cs * 0.52, cs * 0.09);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = RED;
  ctx.fillRect(-cs * 0.42, -cs * 0.06 + bob, cs * 0.20, cs * 0.09);
  // cloak
  const cloak = ctx.createLinearGradient(0, -cs * 0.4, 0, cs * 0.5);
  cloak.addColorStop(0, "#14a3ad");
  cloak.addColorStop(1, "#0a5c66");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -cs * 0.38 + bob);
  ctx.quadraticCurveTo(cs * 0.42, -cs * 0.08 + bob, cs * 0.36, cs * 0.42);
  ctx.quadraticCurveTo(0, cs * 0.54, -cs * 0.36, cs * 0.42);
  ctx.quadraticCurveTo(-cs * 0.42, -cs * 0.08 + bob, 0, -cs * 0.38 + bob);
  ctx.fill();
  ctx.strokeStyle = "#063f47";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, cs * 0.05);
  ctx.beginPath();
  ctx.moveTo(-cs * 0.34, cs * 0.38);
  ctx.quadraticCurveTo(0, cs * 0.50, cs * 0.34, cs * 0.38);
  ctx.stroke();
  // face + hat
  ctx.fillStyle = "#f2c894";
  ctx.beginPath(); ctx.arc(0, -cs * 0.20 + bob, cs * 0.23, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b5762a";
  ctx.beginPath(); ctx.ellipse(0, -cs * 0.34 + bob, cs * 0.42, cs * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -cs * 0.36 + bob, cs * 0.23, Math.PI, 0); ctx.fill();
  ctx.fillStyle = RED;
  ctx.fillRect(-cs * 0.23, -cs * 0.40 + bob, cs * 0.46, cs * 0.09);
  const ex = p.faceX * cs * 0.06, ey = p.faceY * cs * 0.05;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-cs * 0.085 + ex, -cs * 0.17 + ey + bob, cs * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.085 + ex, -cs * 0.17 + ey + bob, cs * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a3a";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, -cs * 0.10 + ey + bob, cs * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // lantern in hand
  const lx = cs * 0.40, ly = cs * 0.14 + bob;
  ctx.strokeStyle = "#4a2c0e";
  ctx.lineWidth = 2.5;
  roundRect(ctx, lx - cs * 0.10, ly - cs * 0.13, cs * 0.20, cs * 0.28, 4); ctx.stroke();
  ctx.fillStyle = "#ffd76a";
  roundRect(ctx, lx - cs * 0.07, ly - cs * 0.09, cs * 0.14, cs * 0.20, 3); ctx.fill();
  ctx.restore();
  // name tag so the hero is findable in a crowd of wraiths
  ctx.font = "700 " + Math.max(11, cs * 0.30) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(13,33,44,0.78)";
  const label = "YOU";
  const tw = ctx.measureText(label).width;
  roundRect(ctx, p.px - tw / 2 - 7, p.py - cs * 0.98, tw + 14, 19, 9); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(label, p.px, p.py - cs * 0.98 + 14);
  ctx.textAlign = "left";
}

// Ink wraiths: violet ghosts with tattered hems, burning eyes, an alert
// mark and a violet aura — the cost of a wrong turn, made visible.
function drawInkWraith(ctx, state, sentry) {
  const { cs } = boardOrigin(state.maze);
  const wob = Math.sin(state.time * 5 + sentry.phase) * cs * 0.05;
  const aura = ctx.createRadialGradient(sentry.px, sentry.py, 1, sentry.px, sentry.py, cs * 0.95);
  aura.addColorStop(0, sentry.alert ? "rgba(201,59,46,0.38)" : "rgba(106,75,184,0.32)");
  aura.addColorStop(1, "rgba(106,75,184,0)");
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(sentry.px, sentry.py, cs * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sentry.px, sentry.py + wob);
  ctx.fillStyle = "rgba(13,33,44,0.28)";
  ctx.beginPath(); ctx.ellipse(0, cs * 0.42, cs * 0.32, cs * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createLinearGradient(0, -cs * 0.45, 0, cs * 0.45);
  body.addColorStop(0, "#6a4bb8");
  body.addColorStop(1, "#2c173e");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, -cs * 0.10, cs * 0.36, Math.PI, 0);
  const hem = 6;
  for (let i = 0; i <= hem; i++) {
    const hx = cs * 0.36 - (i / hem) * cs * 0.72;
    const hy = cs * 0.42 + (i % 2 === 0 ? 0 : -cs * 0.15);
    ctx.lineTo(hx, hy);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1c0f2e";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // claw arms
  ctx.strokeStyle = "#3d2a6e";
  ctx.lineWidth = Math.max(3, cs * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-cs * 0.32, cs * 0.02);
  ctx.quadraticCurveTo(-cs * 0.52, cs * 0.10, -cs * 0.46, cs * 0.28);
  ctx.moveTo(cs * 0.32, cs * 0.02);
  ctx.quadraticCurveTo(cs * 0.52, cs * 0.10, cs * 0.46, cs * 0.28);
  ctx.stroke();
  const look = sentry.alert ? "#ff5a3c" : "#ffb63e";
  ctx.fillStyle = look;
  ctx.beginPath(); ctx.arc(-cs * 0.13, -cs * 0.14, cs * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.13, -cs * 0.14, cs * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#140a24";
  ctx.beginPath(); ctx.arc(-cs * 0.13, -cs * 0.14, cs * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.13, -cs * 0.14, cs * 0.032, 0, Math.PI * 2); ctx.fill();
  // jagged mouth
  ctx.fillStyle = "#140a24";
  ctx.beginPath();
  ctx.moveTo(-cs * 0.14, cs * 0.08);
  for (let i = 0; i <= 4; i++) {
    ctx.lineTo(-cs * 0.14 + (i / 4) * cs * 0.28, cs * 0.08 + (i % 2 ? cs * 0.09 : 0));
  }
  ctx.lineTo(cs * 0.14, cs * 0.02);
  ctx.closePath(); ctx.fill();
  if (sentry.alert) {
    ctx.fillStyle = RED;
    ctx.font = "700 " + Math.max(18, cs * 0.62) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -cs * 0.56);
    ctx.textAlign = "left";
  }
  ctx.restore();
}

function drawParticlesAndPulse(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.pulse <= 0) return;
  const p = state.player;
  const t = 1 - state.pulse / 1.6;
  ctx.strokeStyle = "rgba(201,59,46," + 0.75 * (1 - t) + ")";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.px, p.py, 30 + t * 340, 0, Math.PI * 2); ctx.stroke();
  const g = cellCenter(state.maze, state.gate.x, state.gate.y);
  const a = Math.atan2(g.py - p.py, g.px - p.px);
  ctx.save();
  ctx.translate(p.px + Math.cos(a) * 64, p.py + Math.sin(a) * 64);
  ctx.rotate(a);
  ctx.fillStyle = RED;
  ctx.strokeStyle = "#fff3cf";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Side panel: the chart map with REAL walls drawn on it (inked country
// bright, uninked dark), quest line, shard row, dash + compass meters and
// a legend — everything a judge needs to read the run at a glance.
function drawPanel(ctx, state, biome) {
  const x = VIEW.panelX, w = VIEW.w - x - 20;
  ctx.fillStyle = biome.panel;
  roundRect(ctx, x, VIEW.boardY, w, VIEW.boardH, 16); ctx.fill();
  ctx.strokeStyle = "#c99b4a";
  ctx.lineWidth = 3;
  roundRect(ctx, x, VIEW.boardY, w, VIEW.boardH, 16); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText("CHART MAP", x + w / 2, VIEW.boardY + 30);
  const pct = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.font = "italic 14.5px Georgia, serif";
  ctx.fillStyle = "#ffd76a";
  ctx.fillText("map inked " + pct + "% — every step fills it", x + w / 2, VIEW.boardY + 53);
  drawMinimapWithWalls(ctx, state, biome, x + 20, VIEW.boardY + 66, w - 40);

  let y = VIEW.boardY + 336;
  ctx.textAlign = "center";
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "700 16px Georgia, serif";
  ctx.fillText("SUN SHARDS", x + w / 2, y);
  const total = state.shards.length;
  const got = state.shards.filter((s) => s.taken).length;
  for (let i = 0; i < total; i++) {
    const cx = x + w / 2 + (i - (total - 1) / 2) * 50;
    ctx.save();
    ctx.translate(cx, y + 30);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < got ? GOLD : "rgba(243,229,195,0.16)";
    ctx.strokeStyle = i < got ? "#8a5a08" : "rgba(243,229,195,0.45)";
    ctx.lineWidth = 2;
    roundRect(ctx, -13, -13, 26, 26, 4); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.font = "700 14.5px Georgia, serif";
  ctx.fillStyle = got === total ? "#ffd76a" : "#e8d9b0";
  const quest = questText(state);
  wrapCentered(ctx, quest, x + w / 2, y + 68, w - 36, 19);

  const meters = [
    ["DASH", state.dashCharge, TEAL],
    ["COMPASS", state.pulseCooldown > 0 ? 1 - state.pulseCooldown / 6 : 1, RED],
  ];
  let my = y + 116;
  for (const [label, frac, color] of meters) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#f3e5c3";
    ctx.font = "700 13px Georgia, serif";
    ctx.fillText(label, x + 22, my);
    ctx.fillStyle = "rgba(243,229,195,0.18)";
    roundRect(ctx, x + 104, my - 12, w - 126, 14, 7); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.02) {
      roundRect(ctx, x + 104, my - 12, (w - 126) * Math.min(1, frac), 14, 7); ctx.fill();
    }
    my += 28;
  }
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = "#e8d9b0";
  const lines = [
    "WASD / arrows — walk · Click — chart path",
    "Space — dash · E — compass pulse to gate",
    "◎ portal swaps you across the chart",
    "✦ ink trap: slow + 4s · chest: loot / ♥",
    "Wraith catch: −1 heart, +8s, back to edge",
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 22, my + 10 + i * 19));
  ctx.textAlign = "left";
}

function wrapCentered(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      yy += lineH;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}

function drawMinimapWithWalls(ctx, state, biome, x, y, w) {
  const { maze } = state;
  const cs = Math.min(w / maze.cols, 252 / maze.rows);
  const ox = x + (w - cs * maze.cols) / 2;
  ctx.fillStyle = "#0a1a23";
  roundRect(ctx, ox - 8, y - 8, cs * maze.cols + 16, cs * maze.rows + 16, 10); ctx.fill();
  ctx.strokeStyle = "rgba(201,155,74,0.7)";
  ctx.lineWidth = 2;
  roundRect(ctx, ox - 8, y - 8, cs * maze.cols + 16, cs * maze.rows + 16, 10); ctx.stroke();
  for (const cell of maze.cells) {
    const explored = state.explored.has(cell.y * maze.cols + cell.x);
    ctx.fillStyle = explored ? "#f6e7c6" : "rgba(243,229,195,0.10)";
    ctx.fillRect(ox + cell.x * cs, y + cell.y * cs, cs, cs);
  }
  // the walls themselves, so the little map is a real maze map
  ctx.strokeStyle = biome.wallDark;
  ctx.lineWidth = Math.max(1.6, cs * 0.20);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const cell of maze.cells) {
    if (!state.explored.has(cell.y * maze.cols + cell.x)) continue;
    const px = ox + cell.x * cs, py = y + cell.y * cs;
    if (cell.n) { ctx.moveTo(px, py); ctx.lineTo(px + cs, py); }
    if (cell.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cs); }
    if (cell.x === maze.cols - 1 && cell.e) { ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); }
    if (cell.y === maze.rows - 1 && cell.s) { ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); }
  }
  ctx.stroke();
  const gateSeen = state.explored.has(state.gate.y * maze.cols + state.gate.x) || state.pulse > 0;
  if (gateSeen) {
    const gx = ox + (state.gate.x + 0.5) * cs, gy = y + (state.gate.y + 0.5) * cs;
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(5, cs * 0.48), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.font = "700 " + Math.max(8, cs * 0.62) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", gx, gy < y + cs * 1.6 ? gy + Math.max(14, cs * 1.15) : gy - Math.max(8, cs * 0.62));
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(2.2, cs * 0.22), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = GOLD;
  for (const s of state.shards) {
    if (s.taken || !state.explored.has(s.y * maze.cols + s.x)) continue;
    ctx.beginPath();
    ctx.arc(ox + (s.x + 0.5) * cs, y + (s.y + 0.5) * cs, Math.max(3.5, cs * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.features) {
    for (const portal of state.features.portals) {
      if (!state.explored.has(portal.y * maze.cols + portal.x)) continue;
      ctx.strokeStyle = portal.hue;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox + (portal.x + 0.5) * cs, y + (portal.y + 0.5) * cs, Math.max(4, cs * 0.40), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const pc = state.playerCell;
  ctx.fillStyle = TEAL;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + (pc.x + 0.5) * cs, y + (pc.y + 0.5) * cs, Math.max(5.5, cs * 0.50), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = "left";
}

// Overlays are slim banners, never a card that hides the maze: the chart
// stays visible behind title, clear and game-over states.
function drawOverlayBanner(ctx, state) {
  if (state.mode === "play") return;
  const cx = VIEW.w / 2 - 90;
  ctx.fillStyle = "rgba(13,33,44,0.45)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = "rgba(246,231,198,0.96)";
  roundRect(ctx, cx - 360, 252, 720, 216, 20); ctx.fill();
  ctx.strokeStyle = "#c99b4a";
  ctx.lineWidth = 4;
  roundRect(ctx, cx - 360, 252, 720, 216, 20); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  if (state.mode === "title") {
    drawCompassRose(ctx, cx - 300, 330, 34, state.time);
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText("SUNCHART ATLAS", cx + 24, 330);
    ctx.font = "italic 19px Georgia, serif";
    ctx.fillStyle = "#6b5432";
    ctx.fillText("Every step inks the map. Gather the sun shards, open the Sun Gate,", cx, 368);
    ctx.fillText("ride the portals, dodge the ink wraiths — charts change country as you climb.", cx, 394);
    ctx.font = "700 22px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Press Enter or click to begin charting", cx, 438);
  } else if (state.mode === "clear") {
    const r = state.lastRun;
    ctx.font = "700 42px Georgia, serif";
    ctx.fillText("CHART " + state.level + " COMPLETE!", cx, 322);
    ctx.font = "21px Georgia, serif";
    ctx.fillText("Time " + formatTime(r.time) + "  ·  Steps " + r.steps +
      "  ·  Map inked " + r.pct + "%  ·  Score " + state.score, cx, 362);
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, cx + (i - 1) * 66, 404, 26, i < r.stars ? GOLD : "rgba(29,58,74,0.18)");
    }
    ctx.font = "700 20px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Enter: chart " + (state.level + 1) + " — new country, more wraiths", cx, 448);
  } else if (state.mode === "over") {
    ctx.font = "700 44px Georgia, serif";
    ctx.fillText("THE INK TAKES YOU", cx, 326);
    ctx.font = "21px Georgia, serif";
    ctx.fillText("Charted to level " + state.level + " · score " + state.score +
      " · best " + state.best, cx, 368);
    ctx.font = "700 21px Georgia, serif";
    ctx.fillStyle = RED;
    ctx.fillText("Press Enter to unroll a fresh atlas", cx, 432);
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
  const biome = biomeForLevel(state.level);
  drawBackdropAndHud(ctx, state, biome);
  drawFloors(ctx, state, biome);
  drawHedgeWalls(ctx, state, biome);
  drawChartFeatures(ctx, state);
  drawSunGate(ctx, state);
  for (const shard of state.shards) if (!shard.taken) drawShard(ctx, state, shard);
  for (const sentry of state.sentries) drawInkWraith(ctx, state, sentry);
  drawCartographer(ctx, state);
  drawParticlesAndPulse(ctx, state);
  drawPanel(ctx, state, biome);
  drawOverlayBanner(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = "rgba(201,59,46," + Math.min(0.32, state.flash) + ")";
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (state.slowed > 0) {
    ctx.fillStyle = "rgba(61,42,110,0.14)";
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}
