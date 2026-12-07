// Pocket Pitch — the hand-in for make.fun's best-soccer-game bounty (Node 22, standard
// library only). The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no network
// request). This program copies game/ and screenshots/ beside it into the output
// directory and writes /output/dossier.json, the summary the judge reads, using the
// vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit documents them: the dossier text is capped at
// 163,840 bytes, at most 4 screenshots of 256 KiB each, at most 993 files and 48 MiB
// under game/, and no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// A quick pre-flight of my own, so a bad hand-in fails here with a plain message
// instead of deep inside the dossier builder: every screenshot present, a JPEG or
// PNG, and under its cap; game/index.html present.
const problems: string[] = [];
const shotDir = join(here, 'screenshots');
if (!existsSync(shotDir)) problems.push('screenshots/ is missing');
else {
  const shots = readdirSync(shotDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length === 0) problems.push('screenshots/ holds no image');
  if (shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (max 4)`);
  for (const name of shots) {
    const file = join(shotDir, name);
    const size = lstatSync(file).size;
    if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
    const head = readFileSync(file).subarray(0, 3);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
}
if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
if (problems.length > 0) {
  console.error(`main.ts: refusing to build the dossier:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossierBytes} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
