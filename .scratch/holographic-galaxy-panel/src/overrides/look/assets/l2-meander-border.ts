/**
 * Mock-up revision of L2.2 (l2-meander-border), the spokes (the radials): light grains, not glass tiles
 * (src/tile-grains.ts, src/grain-mirror.ts): each tile an edge cohort round its rim and a faint fill, in
 * the tile's own colour on a seeded deep-to-bright ramp, shimmering at its own phase, additive, on the
 * bloom layer as the tiles were. Only the tiles at the ring crossings stay lit and glowing; the plain
 * tiles between them are dim and unlit (`grains.plain`). No hot step (it read as white dots along the spokes). The tiles' places,
 * sizes, colours and bloom are today's; the grains' numbers are a new branch, `grains`. More of the
 * light in the bloom.
 */
import today from '@proto/look/assets/l2-meander-border.ts';
import { p } from '@proto/look/param.ts';
import { extend, revise } from '@holo/revise.ts';

export default extend(revise(today, { bloomEmission: p(3.8, 1.5, 4.5) }), 'grains', {
  /** Grains per tile: the edge cohort round its rim, and the fill over its top. */
  count: { edge: p(8, 3, 12), fill: p(2, 0, 5) },
  /** The ring's volume: the spokes are radials, not rings: they stay flat. */
  volume: { across: p(0, 0, 3), up: p(0, 0, 3) },
  /** The edge cohort's σ across the rim, in tile widths. */
  jitter: p(0.06, 0.02, 0.12),
  /** L3.5 points: world size, and the floor and ceiling on screen, CSS px. */
  points: { sizeWorld: p(0.016, 0.004, 0.02), minPx: p(1, 0.75, 1.5), maxPx: p(3, 2, 4) },
  /** The edge cohort's alpha and the fill's. */
  alpha: { edge: p(1, 0.5, 1), fill: p(0.6, 0.2, 0.8) },
  /**
   * The light: emission, shimmer depth and rate (rad/s), the beat's depth, and its rate (beats a second:
   * the shared pulse's shape, slower than its 2.4 Hz, so the ring's flash comes seldom).
   */
  emission: p(2.6, 1, 3), shimmer: p(0.25, 0, 0.4), rate: p(1.2, 0.8, 1.6), pulse: p(0, 0, 0.5), beatHz: p(0.4, 0.2, 2.4),
  /**
   * The plain tiles, between the ring crossings: dim and unlit. Their grains' alpha is this share of the
   * lit ones', and their bloom source this share of today's (0: no glow). The crossing tiles (spoke.hot,
   * one in each authority band row) stay lit and glowing.
   */
  plain: { alpha: p(0.35, 0.1, 1), bloom: p(0, 0, 1) },
  /** L9.7 light scene: on paper the grains multiply toward their colour; this scales their alpha there (L3.5's light.particleDensity), so a sparse ring still stains the paper. */
  light: { particleDensity: p(3.5, 1, 6) },
  /** No band on the spokes. */
  band: { gain: p(0, 0, 2), speed: p(0, 0, 0.2), width: p(0.14, 0.05, 0.3) },
});
