// Seeded randomness so the Hollow is the same world every fresh run, yet
// different from any other seed: mulberry32 plus the small helpers the world
// generator and the wolf spawner share.

/** A fast deterministic PRNG from one 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max]. */
export function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

/** One element of an array, uniformly. */
export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Smoothstep between 0 and 1 for dawn/dusk blends. */
export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
