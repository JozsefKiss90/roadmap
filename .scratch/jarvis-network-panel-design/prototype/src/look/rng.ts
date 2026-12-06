/**
 * Seeded noise (spec revision 3, D3; promoted from the S0 drawings by ticket 32): an FNV-1a hash of
 * the seed string, then a murmur-style mix per draw. The same string always gives the same sequence,
 * so every crystal, speck set and particle halo keeps its shape from build to build. Plain maths,
 * no three.js, so Node tests it (rng.test.ts).
 */

/** A generator of numbers in [0, 1) seeded by `seed`: the same seed, the same sequence. */
export function rng(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
