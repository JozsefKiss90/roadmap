/**
 * The REZ construction for the flat voxel tiles: where the light grains of a tile, and of an outline's
 * segments, sit. The L3.1 authority rings, the L2.2 spokes and the L2.3 dial (the tier arcs) are drawn
 * as these grains, not as glass boxes (overrides/assets/kit/voxel.ts, grain-mirror.ts), the way the
 * crystal (crystal-grains.ts) and the L3.5 pyramids are drawn:
 *   - an edge cohort round the tile's rim, stratified (one grain per equal stretch of the rim, at a random
 *     place in it) so every side has light, each displaced across the rim by a clamped ±2.5σ draw of σ
 *     `jitter`: the tile's edges are crowded light, no line;
 *   - a fainter fill, uniform over the tile's top.
 * Given a `volume`, every grain also spreads across the ring and rises off the floor in the ring's derby
 * dome (crystal-grains.ts `derby`, the outer halo's band lifted into 3D), so a ring of tiles becomes a
 * loose, deep band of light, not a flat strip.
 * Positions are in the tile's own units (its top face is the square ±0.5), so the grains scale with the
 * tile. Each grain carries a size scale of .5 + u² and a seed in [0, 1), as the crystal's. Seeded: the same
 * seed gives the same grains. No WebGL: Node tests it.
 */
import { rng } from '@proto/look/rng.ts';
import { derby, type Volume } from './crystal-grains.ts';
import authority from '@holo/overrides/look/assets/l3-authority-rings.ts';
import spokes from '@holo/overrides/look/assets/l2-meander-border.ts';
import dial from '@holo/overrides/look/assets/l2-sigil-ring.ts';

/** A standard normal draw (Box–Muller), clamped to ±2.5σ as the bipyramid's. */
function clampedNormal(r: () => number): number {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.max(-2.5, Math.min(2.5, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
}

const sizeAndSeed = (r: () => number): [number, number] => {
  const u = r();
  return [0.5 + u * u, Math.min(r(), 0.99999994)];
};

export interface TileGrains {
  /** x z per grain, tile units: the top face is the square ±0.5. */
  local: Float32Array;
  /** 1 for the edge cohort (first), 0 for the fill. */
  edge: Float32Array;
  /** Across the ring (the tile's local z, its radial axis) and up off its top, in tile widths: 0 without a volume. */
  radial: Float32Array;
  up: Float32Array;
  scale: Float32Array;
  seed: Float32Array;
}

/** One tile's grains: `counts.edge` round its rim, then `counts.fill` over its top; given a `volume`, in its derby dome. */
export function tileGrains(seed: string, counts: { edge: number; fill: number }, jitter: number, volume?: Volume): TileGrains {
  const r = rng(seed), n = counts.edge + counts.fill;
  const local = new Float32Array(n * 2), edge = new Float32Array(n), scale = new Float32Array(n), seeds = new Float32Array(n);
  const radial = new Float32Array(n), up = new Float32Array(n);
  // the rim as one loop of length 4 (sides +x… in turn); a random start, so no two tiles line up
  const start = r() * 4;
  for (let i = 0; i < n; i += 1) {
    let x: number, z: number;
    if (i < counts.edge) {
      const t = (start + ((i + r()) / counts.edge) * 4) % 4, side = Math.floor(t), f = t - side - 0.5, off = 0.5 + clampedNormal(r) * jitter;
      [x, z] = side === 0 ? [f, -off] : side === 1 ? [off, f] : side === 2 ? [-f, off] : [-off, -f];
      edge[i] = 1;
    } else {
      x = r() - 0.5;
      z = r() - 0.5;
    }
    local.set([x, z], i * 2);
    [scale[i], seeds[i]] = sizeAndSeed(r);
    if (volume && (volume.across > 0 || volume.up > 0)) [radial[i], up[i]] = derby(r, volume);
  }
  return { local, edge, radial, up, scale, seed: seeds };
}

export interface SegmentGrains {
  /** x y z per grain, the segments' own space. */
  positions: Float32Array;
  /** The segment each grain is on. */
  segment: Float32Array;
  scale: Float32Array;
  seed: Float32Array;
}

type V3 = [number, number, number];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * `per` grains on each segment (`segments`: x0 y0 z0 x1 y1 z1 per segment, as a vector line's positions),
 * stratified along it, each displaced across it by a clamped ±2.5σ draw of σ `jitter` in each of two
 * directions: an outline drawn as crowded light.
 */
export function segmentGrains(seed: string, segments: readonly number[], per: number, jitter: number): SegmentGrains {
  const r = rng(seed), count = segments.length / 6, n = count * per;
  const positions = new Float32Array(n * 3), segment = new Float32Array(n), scale = new Float32Array(n), seeds = new Float32Array(n);
  for (let s = 0; s < count; s += 1) {
    const a: V3 = [segments[s * 6]!, segments[s * 6 + 1]!, segments[s * 6 + 2]!];
    const d: V3 = [segments[s * 6 + 3]! - a[0], segments[s * 6 + 4]! - a[1], segments[s * 6 + 5]! - a[2]];
    const u = unit(d), across = unit(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), other = cross(u, across);
    for (let k = 0; k < per; k += 1) {
      const i = s * per + k, t = (k + r()) / per, ja = clampedNormal(r) * jitter, jb = clampedNormal(r) * jitter;
      for (let c = 0; c < 3; c += 1) positions[i * 3 + c] = a[c]! + d[c]! * t + across[c]! * ja + other[c]! * jb;
      segment[i] = s;
      [scale[i], seeds[i]] = sizeAndSeed(r);
    }
  }
  return { positions, segment, scale, seed: seeds };
}

/** The voxel sets drawn as grains, by the set's name, with the revised look's `grains` branch. */
export const GRAIN_TILES = Object.freeze({
  'authority-rings:tiles': { code: 'L3.1', grains: authority.params.grains },
  'meander-border:spoke-tiles': { code: 'L2.2', grains: spokes.params.grains },
  'sigil-ring:dial-blocks': { code: 'L2.3', grains: dial.params.grains },
});

/** The outlines drawn as grains, by the outline's name. */
export const GRAIN_OUTLINES = Object.freeze({
  'sigil-ring:outline': { code: 'L2.3', grains: dial.params.grains, outline: dial.params.grainOutline },
});

export type TileGrainLook = (typeof GRAIN_TILES)[keyof typeof GRAIN_TILES]['grains'];
