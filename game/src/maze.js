// Maze generation for Sunchart Atlas: seeded, braided, always solvable.
// A chart is a grid of cells; each cell knows its four walls. Generation carves
// a spanning tree (recursive backtracker), then knocks through a few extra
// walls so the chart has loops: a wrong turn costs time, never the whole run.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function generateMaze(cols, rows, seed, braidChance) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.cell && !o.cell.seen);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rng() * options.length)];
    cur[pick.d.wall] = false;
    pick.cell[pick.d.opposite] = false;
    pick.cell.seen = true;
    stack.push(pick.cell);
  }
  // Plazas: knock two 2x2 rooms into the chart so chases have arenas and
  // portals/chests have stages, not just corridors.
  for (let room = 0; room < 2; room++) {
    const rx = 1 + Math.floor(rng() * Math.max(1, cols - 3));
    const ry = 1 + Math.floor(rng() * Math.max(1, rows - 3));
    for (const [cx, cy] of [[rx, ry], [rx + 1, ry], [rx, ry + 1], [rx + 1, ry + 1]]) {
      const cell = at(cx, cy);
      if (!cell) continue;
      if (cx === rx && at(cx + 1, cy)) { cell.e = false; at(cx + 1, cy).w = false; }
      if (cy === ry && at(cx, cy + 1)) { cell.s = false; at(cx, cy + 1).n = false; }
    }
  }
  // Braid: open extra walls so chases and shortcuts exist.
  for (const cell of cells) {
    if (rng() > braidChance) continue;
    const closed = DIRS.filter((d) => cell[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy)[d.opposite] = false;
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, at };
}

// A dead end is where a shard feels earned: one way in, one way back out,
// and a wraith behind you turns the retreat into the real puzzle.
export function isDeadEnd(maze, x, y) {
  const cell = maze.at(x, y);
  return [cell.n, cell.e, cell.s, cell.w].filter(Boolean).length === 3;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.at(x, y);
  const out = [];
  for (const d of DIRS) {
    if (!cell[d.wall]) out.push({ x: x + d.dx, y: y + d.dy, dir: d });
  }
  return out;
}

// Breadth-first distances from one cell; used for exit placement, shard
// placement, sentry steering and click-to-chart pathfinding.
export function distancesFrom(maze, sx, sy) {
  const dist = new Map([[sy * maze.cols + sx, 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist.get(cur.y * maze.cols + cur.x);
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const key = nb.y * maze.cols + nb.x;
      if (!dist.has(key)) { dist.set(key, d0 + 1); queue.push(nb); }
    }
  }
  return dist;
}

export function pathBetween(maze, sx, sy, tx, ty) {
  const prev = new Map([[sy * maze.cols + sx, null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const key = nb.y * maze.cols + nb.x;
      if (!prev.has(key)) { prev.set(key, cur); queue.push(nb); }
    }
  }
  if (!prev.has(ty * maze.cols + tx)) return [];
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur) { path.push(cur); cur = prev.get(cur.y * maze.cols + cur.x); }
  return path.reverse();
}

// The farthest reachable cell from the start becomes the Sun Gate.
export function farthestCell(maze, sx, sy) {
  const dist = distancesFrom(maze, sx, sy);
  let best = { x: sx, y: sy, d: 0 };
  for (const [key, d] of dist) {
    if (d > best.d) best = { x: key % maze.cols, y: Math.floor(key / maze.cols), d };
  }
  return best;
}

// Spread pickups apart: greedy max-min distance over cells far from start.
export function spreadCells(maze, count, sx, sy, rng) {
  const dist = distancesFrom(maze, sx, sy);
  const pool = [];
  for (const [key, d] of dist) {
    if (d >= 6) pool.push({ x: key % maze.cols, y: Math.floor(key / maze.cols), d });
  }
  pool.sort((a, b) => b.d - a.d);
  const picked = [];
  const candidates = pool.slice(0, Math.max(24, count * 14));
  while (picked.length < count && candidates.length) {
    let bestIdx = 0, bestScore = -1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      let nearest = 999;
      for (const p of picked) nearest = Math.min(nearest, Math.abs(p.x - c.x) + Math.abs(p.y - c.y));
      const score = (picked.length ? nearest : c.d) + rng() * 2 + (isDeadEnd(maze, c.x, c.y) ? 2.5 : 0);
      if (score > bestScore) { bestScore = score; bestIdx = i; }
    }
    picked.push(candidates.splice(bestIdx, 1)[0]);
  }
  return picked;
}
