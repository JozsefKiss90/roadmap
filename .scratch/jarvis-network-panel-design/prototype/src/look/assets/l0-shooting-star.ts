/**
 * L0.4 shooting-star: its numbers from the redesign (spec D14 "L0 Environment"), as data. The
 * factory (src/assets/l0-shooting-star/factory.ts) draws with these.
 *
 * The white and cyan streak becomes a hairline lavender signal trace: a lavender head on a tail in
 * the wireframe's violet, a little under v1's emission. Cyan leaves it: cyan means active (D3). Its
 * timing, its path, its length and its half width are today's.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l0-shooting-star',
  code: 'L0.4',
  family: 'M06',
  colours: {
    head: 'cyberLavender',
    tail: 'cyberWire',
  },
  params: {
    /** D14: emission glow x 0.8, in 0.5 to 1.0. Today glow x 1. Set to 0.6 so the head's index (about 0.22) stays under the catalogued star's target 0.25 during a flight. */
    emission: emit('glow', p(0.6, 0.5, 1.0)),
    /** The streak's half width as a share of its depth: today's (D14 "half-width unchanged"). */
    halfWidth: g(0.0022),
    /** Seconds between two flights, and one flight's length: today's (D14). */
    gapFromS: g(20),
    gapToS: g(40),
    flightS: g(1.1),
  },
  fixed: {
    /** The streak is on the bloom layer whole, as today; nothing else of it is. */
    bloom: 'all',
    /** No streak under reduced motion, as today. */
    noneUnderReducedMotion: true,
  },
  notes: ['Additive, depthWrite off, as today (M06).'],
});
