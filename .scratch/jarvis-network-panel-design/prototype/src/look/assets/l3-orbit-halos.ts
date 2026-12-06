/**
 * L3.2 orbit-halos, v3 (spec revision 3, D8; ticket 33): the particle halo of the direction frame,
 * ported from the S0 drawing `orbitHalo`. One band of floating particles replaces both v1 dotted
 * orbits: about 1,400 seeded points between halos[0] + 4 and halos[1] + 6 (layout units), spread
 * about the band's middle, in three fixed screen-size classes. No line, no dashes, no satellites
 * (owner ruling).
 *
 * The values are the frame's [S0]; the ranges are D4's (±0.25 px, ±0.1 alpha) and, for the counts
 * and the band, the share an agent may tune without changing the form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-orbit-halos',
  code: 'L3.2',
  family: 'M03',
  colours: {
    /** D6 orbit.speck. */
    speck: 'orbitSpeck',
  },
  params: {
    /** D8: about 1,400 points. */
    count: p(1400, 1200, 1600),
    /** D8: the band runs from halos[0] + this to halos[1] + outerPad, layout units. */
    innerPad: p(4, 0, 8),
    outerPad: p(6, 2, 10),
    /** D8: y 0.03 ± 0.01, world units (jitter is the whole spread, 0.02). */
    y: p(0.03, 0.02, 0.04),
    jitterY: p(0.02, 0, 0.03),
    /** D8: three size classes (the seed, `orbit-halo`, is under `fixed`). */
    classes: {
      /** 80 %: 1.5 px, alpha 0.45. */
      small: { sizePx: p(1.5, 1.25, 1.75), alpha: p(0.45, 0.35, 0.55) },
      /** 17 %: 2.5 px, alpha 0.7. */
      mid: { sizePx: p(2.5, 2.25, 2.75), alpha: p(0.7, 0.6, 0.8) },
      /** 3 %: 4 px, alpha 0.95. */
      big: { sizePx: p(4, 3.75, 4.25), alpha: p(0.95, 0.85, 1) },
    },
    /** The class thresholds of a uniform draw: above `big` is big (3 %), above `mid` mid (17 %). The kit's. */
    thresholds: { mid: g(0.8), big: g(0.97) },
    /**
     * [designed: 33] The halo turns about the centre, one turn in this many seconds: v1's creep rate
     * (the inner orbit's), kept as the halo's only motion. None under reduced motion.
     */
    turnPeriodS: g(600),
  },
  fixed: {
    seed: 'orbit-halo',
    depthTest: true,
    depthWrite: false,
    bloom: false,
    /** Owner ruling (D8): no continuous line, no dashes, no satellites. */
    line: false,
  },
  notes: [
    '[designed: 33] Motion: the whole halo turns at v1\'s creep rate (one turn in 600 s); v1\'s sparkle is gone (the frame has none). Under reduced motion it holds still.',
    '[designed: 33] Low tier: the same points (one draw, square, fixed on screen), so the halo reads the same on both tiers.',
    'One draw: one Points object whose points carry their class\'s size and alpha (the kit\'s pointSet would draw one class a call).',
    '[designed: 33] Light page theme: the scene is painted in the scene theme (D6: orbit.speck is the same in both themes), so the halo is unchanged.',
    'Never on the bloom layer (D5).',
  ],
});
