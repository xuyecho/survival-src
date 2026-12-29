// EMBERFALL — the hand-in program for best-survival-game-20261130-2200.
// Node 22, standard library only. It copies this repository's game/ and
// screenshots/ into /output (or MAKEFUN_OUTPUT_DIR outside the grader) and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// the kit's copy, unchanged. It runs twice in the grader and both runs must
// write the same bytes, so nothing here depends on the clock or the network.
//
// Before writing the dossier it validates the hand-in against the gate's own
// caps and prints a build summary: every file that goes into /output, the
// screenshot sizes, and the totals the judge's outline will show. A refusal
// is printed with the path and the cap it breaks, and the run exits non-zero.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The gate's caps for this competition, as the kit's RULES.txt states them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Walk `dir` and return every entry under it (files and directories) with
 * its path relative to `dir` and its size, in a stable sorted order.
 */
function walkTree(dir: string, rel = ''): { path: string; bytes: number; dir: boolean }[] {
  const found: { path: string; bytes: number; dir: boolean }[] = [];
  for (const entry of readdirSync(join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    const st = lstatSync(join(dir, path));
    if (entry.isDirectory()) {
      found.push({ path, bytes: 0, dir: true });
      found.push(...walkTree(dir, path));
    } else if (entry.isFile()) {
      found.push({ path, bytes: st.size, dir: false });
    } else {
      found.push({ path, bytes: -1, dir: false });
    }
  }
  return found;
}

/**
 * Validate the hand-in the way the gate will: game/ plain files within its
 * caps, index.html present and small enough, 3–4 screenshots within theirs.
 * Returns one line per problem, empty when the hand-in is clean.
 */
function validateHandIn(root: string): string[] {
  const problems: string[] = [];
  const gameDir = join(root, 'game');
  const tree = walkTree(gameDir);
  const files = tree.filter((e) => !e.dir);
  if (tree.length > 993) problems.push(`game/: ${tree.length} entries (max 993)`);
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > 50331648) problems.push(`game/: ${totalBytes} bytes (max 50331648)`);
  for (const f of tree) {
    if (f.bytes === -1) problems.push(`game/${f.path}: not a plain file`);
    if (Buffer.byteLength(f.path) > 1000) problems.push(`game/${f.path}: path over 1000 bytes`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (!index) problems.push('game/index.html: missing');
  else if (index.bytes > 1048576) problems.push(`game/index.html: ${index.bytes} bytes (max 1048576)`);
  const shotsDir = join(root, 'screenshots');
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/: ${shots.length} images (need 3–4)`);
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name}: ${bytes} bytes (max 262144)`);
    if (!/^[A-Za-z0-9._-]+$/.test(name)) problems.push(`screenshots/${name}: bad name`);
  }
  return problems;
}

/** One-line inventory of what this run is handing in, for the build log. */
function buildSummary(root: string): string {
  const gameFiles = walkTree(join(root, 'game')).filter((e) => !e.dir);
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  const shots = readdirSync(join(root, 'screenshots'), { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => ({ name: e.name, bytes: lstatSync(join(root, 'screenshots', e.name)).size }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const lines = [
    'EMBERFALL hand-in:',
    `  game/: ${gameFiles.length} files, ${gameBytes} bytes`,
    ...gameFiles.map((f) => `    game/${f.path} (${f.bytes} B)`),
    `  screenshots/: ${shots.length} images`,
    ...shots.map((s) => `    screenshots/${s.name} (${s.bytes} B)`),
  ];
  return lines.join('\n');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const problems = validateHandIn(out);
if (problems.length > 0) {
  console.error('main.ts: hand-in refused before the dossier:\n' + problems.map((p) => `  ${p}`).join('\n'));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(buildSummary(out));
    console.log(`dossier.json written (${lstatSync(join(out, 'dossier.json')).size} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
