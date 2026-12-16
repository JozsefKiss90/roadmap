/**
 * Mock-up revision of L3.1 (l3-authority-rings): the rings are light grains, not glass tiles (src/tile-grains.ts,
 * src/grain-mirror.ts): each tile an edge cohort round its rim and a faint fill, in the tile's own
 * colour on a seeded deep-to-bright ramp, shimmering at its own phase, added up (additive, no depth write),
 * on the bloom layer as the tiles were. A band of brighter light travels round each ring, as the
 * pyramid band travels its faces. The tiles' places, sizes, colours and bloom are today's; the grains'
 * numbers are a new branch, `grains`, in L3.5's vocabulary. A little more of the light in the bloom.
 */
import today from '@proto/look/assets/l3-authority-rings.ts';
import { p } from '@proto/look/param.ts';
import { extend, revise } from '@holo/revise.ts';

export default extend(revise(today, { bloomEmission: p(4, 1.5, 4.5) }), 'grains', {
  /** Grains per tile: the edge cohort round its rim, and the fill over its top. */
  count: { edge: p(2, 1, 12), fill: p(2, 0, 5) },
  /** The ring's volume: a derby volume, the outer halo's band lifted into 3D (crystal-grains.ts `derby`): each grain spreads `across` either side of the ring and rises up to `up` off the tile at the band's middle, in tile widths. */
  volume: { across: p(1.6, 0, 3), up: p(1.6, 0, 3) },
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
  /** L9.7 light scene: on paper the grains multiply toward their colour; this scales their alpha there (L3.5's light.particleDensity), so a sparse ring still stains the paper. */
  light: { particleDensity: p(3.5, 1, 6) },
  /** L3.5's band, round the ring (one band a turn): emission gain, speed (turns/s), width (share of a turn). */
  band: { gain: p(1.6, 0, 2), speed: p(0.08, 0, 0.2), width: p(0.14, 0.05, 0.3) },
});
