/**
 * Mock-up revision of L2.3 (l2-sigil-ring), the dial (the tier arcs): light grains, not voxel blocks
 * (src/tile-grains.ts, src/grain-mirror.ts): each block's top an edge cohort round its rim and a faint
 * fill, in the block's own colour (lit, unlit, and a hovered or focused tier's light, as today) on a seeded
 * deep-to-bright ramp, shimmering, additive, on the bloom layer as the blocks were. The last lit block's
 * outline is light grains along its edges (`grainOutline`), no line, and the dial's edges beat on the
 * shared pulse (`grains.pulse`, the outline's vibration before). The blocks' places, sizes, colours,
 * counts and states are today's; the grains' numbers are new branches, `grains` and `grainOutline`.
 */
import today from '@proto/look/assets/l2-sigil-ring.ts';
import { p } from '@proto/look/param.ts';
import { extend } from '@holo/revise.ts';

const grown = extend(today, 'grains', {
  /** Grains per block: the edge cohort round its top's rim, and the fill over it. */
  count: { edge: p(2, 1, 12), fill: p(2, 0, 5) },
  /** The ring's volume: a derby volume, the outer halo's band lifted into 3D (crystal-grains.ts `derby`): each grain spreads `across` either side of the ring and rises up to `up` off the tile at the band's middle, in tile widths. */
  volume: { across: p(1.2, 0, 3), up: p(1.6, 0, 3) },
  /** The edge cohort's σ across the rim, in block widths. */
  jitter: p(0.06, 0.02, 0.12),
  /** L3.5 points: world size, and the floor and ceiling on screen, CSS px. */
  points: { sizeWorld: p(0.016, 0.004, 0.02), minPx: p(1, 0.75, 1.5), maxPx: p(3, 2, 4) },
  /** The edge cohort's alpha and the fill's. */
  alpha: { edge: p(1, 0.5, 1), fill: p(0.6, 0.2, 0.8) },
  /**
   * The light: emission, shimmer depth and rate (rad/s), the beat's depth, and its rate (beats a second:
   * the shared pulse's shape, slower than its 2.4 Hz, so the ring's flash comes seldom).
   */
  emission: p(2.6, 1, 3), shimmer: p(0.2, 0, 0.4), rate: p(1.2, 0.8, 1.6), pulse: p(0.35, 0, 0.5), beatHz: p(0.4, 0.2, 2.4),
  /** L9.7 light scene: on paper the grains multiply toward their colour; this scales their alpha there (L3.5's light.particleDensity), so a sparse ring still stains the paper. */
  light: { particleDensity: p(3.5, 1, 6) },
  /** No band on the dial. */
  band: { gain: p(0, 0, 2), speed: p(0, 0, 0.2), width: p(0.14, 0.05, 0.3) },
});

export default extend(grown, 'grainOutline', {
  /** Grains on each edge of the outlined block, and their σ across the edge, in block widths. */
  perEdge: p(5, 3, 8), jitter: p(0.04, 0.01, 0.08),
});
