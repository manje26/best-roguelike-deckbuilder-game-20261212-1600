// Seeded randomness for Cinder Atlas.
//
// Every roll in a run — the map, the shuffles, the enemy intents, the card
// rewards — comes from one mulberry32 stream whose 32-bit state lives inside
// the serialisable run object. That buys three things: a run is reproducible
// from its seed (shown on the title screen and the HUD), a saved run resumes
// with the exact same future, and the screenshot scenes are byte-stable.
//
// Cosmetic randomness (ember particles, star fields) uses a separate local
// stream in the renderer so it can never perturb gameplay.

/** Hash any seed text/number into a 32-bit integer. */
export function hashSeed(value) {
  const text = String(value ?? 'cinder');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Advance the run's stream and return a float in [0, 1). */
export function nextFloat(run) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let t = run.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [lo, hi], inclusive. */
export function nextInt(run, lo, hi) {
  return lo + Math.floor(nextFloat(run) * (hi - lo + 1));
}

/** True with probability p. */
export function chance(run, p) {
  return nextFloat(run) < p;
}

/** Pick one element. */
export function pick(run, list) {
  return list[Math.floor(nextFloat(run) * list.length)];
}

/** Pick n distinct elements (fewer if the list is short). */
export function sample(run, list, n) {
  const pool = list.slice();
  shuffle(run, pool);
  return pool.slice(0, Math.min(n, pool.length));
}

/** In-place Fisher–Yates shuffle driven by the run stream. */
export function shuffle(run, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(run) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Weighted pick from [[value, weight], ...]. */
export function weighted(run, pairs) {
  let total = 0;
  for (const [, w] of pairs) total += w;
  let roll = nextFloat(run) * total;
  for (const [value, w] of pairs) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return pairs[pairs.length - 1][0];
}

/** A tiny standalone stream for purely visual scatter. */
export function visualStream(seed) {
  const box = { rng: hashSeed(seed) };
  return () => nextFloat(box);
}
