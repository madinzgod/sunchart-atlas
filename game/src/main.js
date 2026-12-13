// Sunchart Atlas — game logic.
// You are a cartographer trapped inside your own atlas. Each chart is a fresh
// procedural maze in a new biome: walk it and the dark ink sea inks itself
// into bright country (board + walled minimap), gather every sun shard to
// unchain the Sun Gate, ride portal pairs, dodge ink traps and wraiths that
// steer by the same corridors you do, and loot relic chests on the way.
// Runs are timed, steps are counted, wrong turns cost hearts and seconds.

import { generateMaze, farthestCell, spreadCells, pathBetween, distancesFrom, openNeighbours, makeRng } from "./maze.js";
import { render, VIEW, boardOrigin, cellCenter } from "./render.js";
import { placeChartFeatures, portalLanding } from "./features.js";
import { sfx, ensureAudio, toggleMute } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

const state = {
  mode: "title", // title | play | clear | over
  time: 0,
  level: 1,
  score: 0,
  best: Number(localStorage.getItem("sunchart-best") || 0),
  hearts: 3,
  elapsed: 0,
  steps: 0,
  maze: null,
  gate: { x: 0, y: 0 },
  shards: [],
  sentries: [],
  explored: new Set(),
  trail: [],
  particles: [],
  player: { x: 0, y: 0, px: 0, py: 0, faceX: 1, faceY: 0 },
  playerCell: { x: 0, y: 0 },
  path: [],
  dashCharge: 1,
  dashing: 0,
  pulse: 0,
  pulseCooldown: 0,
  invuln: 0,
  flash: 0,
  features: null,
  slowed: 0,
  combo: 0,
  comboTimer: 0,
  lastRun: { time: 0, steps: 0, pct: 0, bonus: 0, stars: 0 },
};

const keys = new Set();
let seedBase = 20261212;

function levelSpec(level) {
  // Charts grow and change biome; cells stay big enough that hero, wraiths
  // and gate read at thumbnail size. Difficulty comes from wraith count and
  // speed, trap count and shard spread — not from shrinking the art.
  return {
    cols: Math.min(23, 15 + level * 2),
    rows: Math.min(15, 11 + level),
    shards: Math.min(5, 2 + level),
    sentries: Math.min(6, 1 + level),
    braid: 0.18,
  };
}

function startLevel(level) {
  const spec = levelSpec(level);
  const seed = seedBase + level * 7919;
  const rng = makeRng(seed ^ 0x9e3779b9);
  state.maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  state.level = level;
  state.elapsed = 0;
  state.steps = 0;
  state.explored = new Set();
  state.trail = [];
  state.particles = [];
  state.path = [];
  state.dashCharge = 1;
  state.dashing = 0;
  state.pulse = 0;
  state.pulseCooldown = 0;
  state.invuln = 0;

  const start = { x: 0, y: spec.rows - 1 };
  state.playerCell = { ...start };
  const c = cellCenter(state.maze, start.x, start.y);
  state.player = { x: start.x, y: start.y, px: c.px, py: c.py, faceX: 1, faceY: 0 };

  const far = farthestCell(state.maze, start.x, start.y);
  state.gate = { x: far.x, y: far.y };
  state.shards = spreadCells(state.maze, spec.shards, start.x, start.y, rng)
    .filter((s) => !(s.x === far.x && s.y === far.y))
    .map((s) => ({ x: s.x, y: s.y, taken: false }));

  state.slowed = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.features = placeChartFeatures(state.maze, spreadCells, rng, level,
    [start, state.gate, ...state.shards]);
  for (const p of state.features.portals) revealAround(p.x, p.y, 1);

  const spawns = spreadCells(state.maze, spec.sentries, start.x, start.y, rng);
  state.sentries = spawns.map((s, i) => {
    const sc = cellCenter(state.maze, s.x, s.y);
    return {
      x: s.x, y: s.y, px: sc.px, py: sc.py,
      tx: s.x, ty: s.y, phase: i * 1.7, alert: false,
      speed: 1.55 + level * 0.14 + i * 0.08, repath: 0,
    };
  });
  revealAround(start.x, start.y, 2);
}

function revealAround(x, y, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
      if (Math.abs(dx) + Math.abs(dy) <= radius + 1) {
        state.explored.add(ny * state.maze.cols + nx);
      }
    }
  }
}

function burst(px, py, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 130;
    state.particles.push({
      x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      r: 2 + Math.random() * 3.5, life: 0.7, maxLife: 0.7, color,
    });
  }
}

// --- movement -------------------------------------------------------------
// The player glides cell to cell; held keys queue the next turn so corners
// feel instant. Clicking charts a BFS path and walks it until a key interrupts.

let moveFrom = null, moveTo = null, moveT = 1;

function tryStep(dx, dy) {
  if (moveTo) return false;
  const cell = state.maze.at(state.playerCell.x, state.playerCell.y);
  const wall = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
  if (cell[wall]) return false;
  moveFrom = { ...state.playerCell };
  moveTo = { x: state.playerCell.x + dx, y: state.playerCell.y + dy };
  moveT = 0;
  state.player.faceX = dx; state.player.faceY = dy;
  return true;
}

function heldDirection() {
  if (keys.has("arrowleft") || keys.has("a")) return [-1, 0];
  if (keys.has("arrowright") || keys.has("d")) return [1, 0];
  if (keys.has("arrowup") || keys.has("w")) return [0, -1];
  if (keys.has("arrowdown") || keys.has("s")) return [0, 1];
  return null;
}

function arrive(cellPos) {
  state.playerCell = { ...cellPos };
  const here = cellCenter(state.maze, cellPos.x, cellPos.y);
  state.player.px = here.px;
  state.player.py = here.py;
  state.steps++;
  revealAround(cellPos.x, cellPos.y, 2);
  state.trail.push({ x: cellPos.x, y: cellPos.y });
  if (state.trail.length > 220) state.trail.shift();
  sfx.step();
  for (const shard of state.shards) {
    if (!shard.taken && shard.x === cellPos.x && shard.y === cellPos.y) {
      shard.taken = true;
      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.comboTimer = 9;
      state.score += 150 + (state.combo - 1) * 50;
      const c = cellCenter(state.maze, shard.x, shard.y);
      burst(c.px, c.py, "#e8a020", 30);
      if (state.shards.every((s) => s.taken)) { sfx.gateOpen(); state.pulse = 1.6; }
      else sfx.shard();
    }
  }
  arriveOnChartFeatures(cellPos);
  if (cellPos.x === state.gate.x && cellPos.y === state.gate.y) {
    if (state.shards.every((s) => s.taken)) finishLevel();
    else { sfx.locked(); state.flash = Math.max(state.flash, 0.12); }
  }
}

// Portals swap you across the chart, ink traps slow you and burn 4 seconds,
// relic chests pay score (or a heart). Each is a route decision, not decor.
function arriveOnChartFeatures(cellPos) {
  const f = state.features;
  if (!f) return;
  for (const trap of f.traps) {
    if (!trap.sprung && trap.x === cellPos.x && trap.y === cellPos.y) {
      trap.sprung = true;
      state.slowed = 2.6;
      state.elapsed += 4;
      state.combo = 0;
      state.flash = Math.max(state.flash, 0.18);
      burst(state.player.px, state.player.py, "#6a4bb8", 24);
      sfx.locked();
    }
  }
  for (const chest of f.chests) {
    if (!chest.opened && chest.x === cellPos.x && chest.y === cellPos.y) {
      chest.opened = true;
      if (chest.heart && state.hearts < 3) state.hearts++;
      state.score += chest.heart ? 120 : 220;
      burst(state.player.px, state.player.py, "#ffd76a", 30);
      sfx.shard();
    }
  }
  const landing = portalLanding(f, cellPos);
  if (landing) {
    f.portalCooldown = 1.6;
    state.path = [];
    state.playerCell = { x: landing.x, y: landing.y };
    const c = cellCenter(state.maze, landing.x, landing.y);
    burst(state.player.px, state.player.py, "#19b8c9", 26);
    state.player.px = c.px;
    state.player.py = c.py;
    revealAround(landing.x, landing.y, 2);
    state.trail.push({ x: landing.x, y: landing.y });
    burst(c.px, c.py, "#e86ad0", 26);
    sfx.pulse();
  }
}

function finishLevel() {
  const pct = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  const par = 26 + state.level * 14;
  const bonus = Math.max(0, Math.round((par - state.elapsed) * 10)) + pct * 2;
  state.score += 300 + bonus;
  const stars = state.elapsed <= par * 0.75 ? 3 : state.elapsed <= par * 1.25 ? 2 : 1;
  state.lastRun = { time: state.elapsed, steps: state.steps, pct, bonus, stars };
  state.mode = "clear";
  sfx.win();
  const c = cellCenter(state.maze, state.gate.x, state.gate.y);
  burst(c.px, c.py, "#ffb63e", 60);
}

function caught() {
  state.hearts--;
  state.elapsed += 8; // a wrong turn costs time, visibly
  state.flash = 0.4;
  state.invuln = 2.2;
  sfx.caught();
  burst(state.player.px, state.player.py, "#c93b2e", 30);
  if (state.hearts <= 0) {
    state.mode = "over";
    state.best = Math.max(state.best, state.score);
    localStorage.setItem("sunchart-best", String(state.best));
    sfx.lose();
    return;
  }
  // thrown back to the chart's edge, shards kept
  const start = { x: 0, y: state.maze.rows - 1 };
  state.playerCell = { ...start };
  moveFrom = moveTo = null; moveT = 1;
  state.path = [];
  const c = cellCenter(state.maze, start.x, start.y);
  state.player.px = c.px; state.player.py = c.py;
  revealAround(start.x, start.y, 2);
}

// --- sentries --------------------------------------------------------------
// Ink wraiths wander until you are within scent range, then steer down the
// corridors by BFS distance — they never cheat through walls.

function updateSentries(dt) {
  const dist = distancesFrom(state.maze, state.playerCell.x, state.playerCell.y);
  for (const s of state.sentries) {
    const myDist = dist.get(s.y * state.maze.cols + s.x) ?? 999;
    s.alert = myDist <= 7;
    const target = cellCenter(state.maze, s.tx, s.ty);
    const dx = target.px - s.px, dy = target.py - s.py;
    const len = Math.hypot(dx, dy);
    const cs = boardOrigin(state.maze).cs;
    const speed = cs * s.speed * (s.alert ? 1.18 : 0.72);
    if (len < 3) {
      s.x = s.tx; s.y = s.ty;
      const options = openNeighbours(state.maze, s.x, s.y);
      if (!options.length) continue;
      let pick;
      if (s.alert && Math.random() < 0.86) {
        options.sort((a, b) =>
          (dist.get(a.y * state.maze.cols + a.x) ?? 999) -
          (dist.get(b.y * state.maze.cols + b.x) ?? 999));
        pick = options[0];
      } else {
        pick = options[Math.floor(Math.random() * options.length)];
      }
      s.tx = pick.x; s.ty = pick.y;
    } else {
      s.px += (dx / len) * Math.min(len, speed * dt);
      s.py += (dy / len) * Math.min(len, speed * dt);
    }
    if (state.invuln <= 0 && state.mode === "play") {
      const d = Math.hypot(s.px - state.player.px, s.py - state.player.py);
      if (d < cs * 0.52) caught();
    }
  }
}

// --- main loop -------------------------------------------------------------

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  state.time += dt;
  if (state.flash > 0) state.flash -= dt;
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.mode === "play") {
    state.elapsed += dt;
    if (state.invuln > 0) state.invuln -= dt;
    if (state.pulse > 0) state.pulse -= dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    if (state.slowed > 0) state.slowed -= dt;
    if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }
    if (state.features && state.features.portalCooldown > 0) state.features.portalCooldown -= dt;
    state.dashCharge = Math.min(1, state.dashCharge + dt / 2.6);
    if (state.dashing > 0) state.dashing -= dt;

    if (!moveTo) {
      const dir = heldDirection();
      if (dir) { state.path = []; tryStep(dir[0], dir[1]); }
      else if (state.path.length) {
        const next = state.path[0];
        if (tryStep(next.x - state.playerCell.x, next.y - state.playerCell.y)) state.path.shift();
        else state.path = [];
      }
    }
    if (moveTo) {
      const speed = (state.dashing > 0 ? 11 : 6.2) * (state.slowed > 0 ? 0.45 : 1);
      moveT += dt * speed;
      const a = cellCenter(state.maze, moveFrom.x, moveFrom.y);
      const b = cellCenter(state.maze, moveTo.x, moveTo.y);
      const t = Math.min(1, moveT);
      state.player.px = a.px + (b.px - a.px) * t;
      state.player.py = a.py + (b.py - a.py) * t;
      if (moveT >= 1) {
        const arrived = moveTo;
        moveFrom = moveTo = null; moveT = 1;
        arrive(arrived);
        // chain the next held turn in the same frame: corners feel instant
        if (state.mode === "play") {
          const dir = heldDirection();
          if (dir) tryStep(dir[0], dir[1]);
        }
      }
    }
    updateSentries(dt);
  }
  render(ctx, state);
  requestAnimationFrame(frame);
}

// --- input -----------------------------------------------------------------

function beginRun() {
  ensureAudio();
  state.score = 0;
  state.hearts = 3;
  seedBase = 20261212 + Math.floor(Math.random() * 50000);
  startLevel(1);
  state.mode = "play";
}

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  ensureAudio();
  if (k === "enter") {
    if (state.mode === "title" || state.mode === "over") beginRun();
    else if (state.mode === "clear") { startLevel(state.level + 1); state.mode = "play"; }
    return;
  }
  if (k === "m") { toggleMute(); return; }
  if (state.mode !== "play") return;
  if (k === " " && state.dashCharge >= 0.45) {
    state.dashing = 0.55;
    state.dashCharge = 0;
    sfx.dash();
    burst(state.player.px, state.player.py, "#0e7c86", 12);
    return;
  }
  if (k === "e" && state.pulseCooldown <= 0) {
    state.pulse = 1.6;
    state.pulseCooldown = 6;
    revealAround(state.gate.x, state.gate.y, 1);
    sfx.pulse();
    return;
  }
  if (k === "r") { startLevel(state.level); return; }
  keys.add(k);
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  if (state.mode === "title" || state.mode === "over") { beginRun(); return; }
  if (state.mode === "clear") { startLevel(state.level + 1); state.mode = "play"; return; }
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * VIEW.w;
  const my = ((e.clientY - rect.top) / rect.height) * VIEW.h;
  const { cs, ox, oy } = boardOrigin(state.maze);
  const cx = Math.floor((mx - ox) / cs);
  const cy = Math.floor((my - oy) / cs);
  if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return;
  const path = pathBetween(state.maze, state.playerCell.x, state.playerCell.y, cx, cy);
  if (path.length > 1) {
    state.path = path.slice(1);
    const c = cellCenter(state.maze, cx, cy);
    burst(c.px, c.py, "#c93b2e", 10);
  }
});

// A living title screen: chart 1 already inked in behind the card.
startLevel(1);
revealAround(state.gate.x, state.gate.y, 3);
for (const s of state.shards) revealAround(s.x, s.y, 2);
requestAnimationFrame(frame);

// Small hook so screenshots can stage honest mid-run states of the real game.
window.__sunchart = { state, startLevel, beginRun, revealAround, arrive, tryStep, cellCenter };
