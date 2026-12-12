// Cinder Atlas — make.fun entry program (Node 22, standard library only).
//
// The game itself is the game/ folder beside this file: plain static files
// (index.html plus ES modules, no build step, no network requests) that a
// desktop browser plays offline. This program hands it in: it copies game/
// and screenshots/ to the output directory (/output in the grader's
// container, or $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json — the
// summary the judge reads — with the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        # then open http://localhost:8080 to play
//
// Cinder Atlas is a complete roguelike deckbuilder: a seeded branching map
// of 15 floors (battles, elites, shops, rests, events, treasure, a boss),
// energy/hand/draw/discard combat against enemies with telegraphed intents,
// Block/Strength/Weak/Vulnerable/Cinder statuses, 36 draftable cards with
// upgraded forms, 12 relics, potions, a deck viewer, synthesized WebAudio,
// and win/lose screens with a scored run summary.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB, a bounded game tree,
// and a dossier text budget the source must fit inside.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Pre-flight checks with messages a human can act on, before the dossier
// builder gets its say. These mirror the deliverables in the brief: a
// playable game/index.html, the vendored library untouched beside it, and
// 3–4 real screenshots.
function preflight(): void {
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index)) fail('game/index.html is missing — the game has no front door');
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) {
    fail('vendor/makefun-game.ts is missing — copy it from the kit unchanged');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ holds ${shots.length} images — the brief asks for 3 or 4`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > caps.screenshots.max_bytes) {
      fail(`screenshots/${shot} is ${bytes} bytes — over the ${caps.screenshots.max_bytes} cap`);
    }
  }
}

preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

/** One-line inventory of what is being handed in, for the local run log. */
function entrySummary(): string {
  const walk = (dir: string, prefix = ''): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory()
      ? walk(join(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`]));
  const gameFiles = walk(join(here, 'game'));
  const sourceBytes = gameFiles
    .filter((name) => /\.(js|html|css)$/.test(name))
    .reduce((sum, name) => sum + statSync(join(here, 'game', name)).size, 0);
  const shots = readdirSync(join(here, 'screenshots'))
    .filter((name) => /\.(png|jpe?g)$/i.test(name)).sort();
  return `${gameFiles.length} game files (${sourceBytes} source bytes), `
    + `${shots.length} screenshots (${shots.join(', ')})`;
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Cinder Atlas handed in: ${entrySummary()}; `
    + `dossier.json is ${dossier.length} bytes in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written — buildDossier refuses this entry: ${err.message}`);
  }
  throw err;
}
