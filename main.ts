// Hand-in program for Sunchart Atlas (make.fun best-maze-game).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier, byte for byte as the gate expects.
// Runs on Node 22 standard library only, twice, with identical output.

import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTree(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) throw new Error("missing " + name + "/ beside main.ts");
  cpSync(from, join(out, name), { recursive: true });
}

function main(): void {
  mkdirSync(out, { recursive: true });
  copyTree("game");
  copyTree("screenshots");
  const dossier = buildDossier(root, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, "dossier.json"), dossier);
  if (dossier.length > 1572864) throw new Error("dossier over the 1.5 MiB cap: " + dossier.length);
  console.log("sunchart-atlas: game + screenshots copied, dossier " + dossier.length + " bytes");
}

main();
