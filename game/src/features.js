// Chart features for Sunchart Atlas: biomes, portal pairs, ink traps and
// relic chests. Every chart re-rolls its biome, so the atlas keeps changing
// country under your boots — hedge country, ember dunes, the violet inkdeep,
// frost charts — and each biome repaints walls, floors, fog and light.

export const BIOMES = [
  {
    name: "Verdant Hedge Country", tag: "hedges, fireflies, old stone",
    sky: ["#f7e8bd", "#ecd49b"], floorA: "#fdf3d0", floorB: "#f3dfae",
    wall: "#1e5c46", wallTop: "#2f8f5f", wallDark: "#123c2d", leaf: "#57b06a",
    fog: "#17352e", fogStar: "#ffe9a8", accent: "#e8a020", panel: "#14342c",
  },
  {
    name: "Ember Dune Chart", tag: "sandstone, cinders, mirage light",
    sky: ["#f9dfae", "#eebd7d"], floorA: "#fdeec4", floorB: "#f5d492",
    wall: "#8a4a22", wallTop: "#c97a35", wallDark: "#5c2f14", leaf: "#e8a020",
    fog: "#3d2412", fogStar: "#ffd76a", accent: "#c93b2e", panel: "#3a2313",
  },
  {
    name: "Violet Inkdeep", tag: "crystal ink, wraith weather",
    sky: ["#e6dcf7", "#c9b4e8"], floorA: "#f4edff", floorB: "#ddcdf5",
    wall: "#3d2a6e", wallTop: "#6a4bb8", wallDark: "#241647", leaf: "#b18cff",
    fog: "#1c1238", fogStar: "#e6dcff", accent: "#ffb63e", panel: "#211547",
  },
  {
    name: "Frostline Atlas", tag: "pine ice, aurora ink, thin air",
    sky: ["#e2f2f7", "#bcd9e8"], floorA: "#f4fbff", floorB: "#d3e9f4",
    wall: "#1d4e63", wallTop: "#2f86a8", wallDark: "#123242", leaf: "#7fd4c9",
    fog: "#102c3d", fogStar: "#c9f4ff", accent: "#e86a92", panel: "#122f42",
  },
];

export function biomeForLevel(level) {
  return BIOMES[(level - 1) % BIOMES.length];
}

// Deterministic per-cell hash: decorations (torches, crystals, tufts) are
// placed by hash, never by Math.random, so a chart always renders the same.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

// Scatter the chart's furniture on spread-out cells away from start, gate
// and shards: one portal pair that swaps your position across the chart,
// ink traps that slow you and burn seconds, and relic chests worth score
// (and, rarely, a heart back). Wrong turns now cost more than steps.
export function placeChartFeatures(maze, spread, rng, level, reserved) {
  const taken = new Set(reserved.map((c) => c.y * maze.cols + c.x));
  const claim = (cells) => cells.filter((c) => {
    const k = c.y * maze.cols + c.x;
    if (taken.has(k)) return false;
    taken.add(k);
    return true;
  });
  const portalCells = claim(spread(maze, 2, 0, maze.rows - 1, rng));
  const portals = portalCells.length === 2
    ? [{ x: portalCells[0].x, y: portalCells[0].y, hue: "#19b8c9" },
       { x: portalCells[1].x, y: portalCells[1].y, hue: "#e86ad0" }]
    : [];
  const traps = claim(spread(maze, Math.min(6, 2 + level), 0, maze.rows - 1, rng))
    .map((c) => ({ x: c.x, y: c.y, sprung: false }));
  const chests = claim(spread(maze, 2, 0, maze.rows - 1, rng))
    .map((c, i) => ({ x: c.x, y: c.y, opened: false, heart: i === 0 && level >= 2 }));
  return { portals, traps, chests, portalCooldown: 0 };
}

// Stepping on a portal throws you to its twin — a route tool that can save
// a run or drop you beside a wraith. Returns the landing cell or null.
export function portalLanding(features, cellPos) {
  if (features.portalCooldown > 0) return null;
  const i = features.portals.findIndex((p) => p.x === cellPos.x && p.y === cellPos.y);
  if (i < 0) return null;
  return features.portals[1 - i];
}

export function questText(state) {
  const got = state.shards.filter((s) => s.taken).length;
  if (got < state.shards.length) {
    return "Quest: gather " + (state.shards.length - got) + " more sun shard" +
      (state.shards.length - got === 1 ? "" : "s") + " to unchain the Sun Gate";
  }
  return "Quest: the Sun Gate stands open — run for the EXIT!";
}
