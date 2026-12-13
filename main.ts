// Sunchart Atlas hand-in: ship the living atlas exactly as it plays.
// The grader runs this twice in a sandbox with no network; both runs must
// write identical bytes, so nothing here reads a clock or a random source.
// Output is game/, screenshots/ and the dossier the judge reads, built by
// the kit's own buildDossier so the gate's byte comparison matches.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const DOSSIER_CAP_BYTES = 1_572_864; // the gate refuses anything larger

function shipDirectory(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) {
    throw new Error(`sunchart-atlas: ${name}/ is missing beside main.ts`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

function writeDossier(): number {
  const dossier = buildDossier(repoRoot, {
    text_max_bytes: 163_840,
    screenshots: { max: 4, max_bytes: 262_144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  if (dossier.length > DOSSIER_CAP_BYTES) {
    throw new Error(`sunchart-atlas: dossier ${dossier.length} bytes exceeds the 1.5 MiB cap`);
  }
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  return dossier.length;
}

mkdirSync(outputDir, { recursive: true });
shipDirectory("game");
shipDirectory("screenshots");
const dossierBytes = writeDossier();
console.log(`sunchart-atlas: atlas shipped, dossier ${dossierBytes} bytes`);
