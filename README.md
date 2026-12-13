# sunchart-atlas

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/madinzgod/sunchart-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/madinzgod/sunchart-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Sunchart Atlas — the maze that inks itself. You are a cartographer trapped
inside your own atlas: unexplored chart is a dark ink sea, and every step
inks bright country into it and into the walled minimap. Sun shards unchain
the red-gold Sun Gate; portal pairs swap you across the chart, ink traps
slow you and burn seconds, relic chests pay loot or a heart, and ink wraiths
steer down the same corridors you do. Charts grow and change biome — hedge
country, ember dunes, violet inkdeep, frostline — runs are timed and
step-counted, and a wrong turn costs a heart plus eight seconds. Walk with
WASD or the arrow keys, click any corridor to chart a path there, dash with
Space, and fire a compass pulse with E when the gate is lost. M mutes the
brass blips; R re-unrolls the current chart.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
