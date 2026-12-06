/**
 * L9.2 scanline-grade: its numbers from the redesign's post-processing table (spec D13), as data.
 * Each is what the effect draws with today, beside the value the spec proposes and the range it
 * may be tuned in. The keys are GRADE's own (src/effects/l9-scanline-grade/effect.ts).
 *
 * The effect (v3, in review) draws with these values: its GRADE reads them from here. `today` is v1's
 * value. Ticket 40 (spec revision 3, D5) set the scanlines to 0; the fringe and the vignette stay
 * at their proposed values, which the frame does not contradict (its corners are as dark).
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l9-scanline-grade',
  code: 'L9.2',
  family: null,
  colours: {},
  params: {
    /** Scanline darkening at the middle of a line: 0, spec revision 3 D5 ("scanlines stay at 0"; ticket 40). */
    scan: tuned(0.045, 0, 0, 0.045),
    /** Device pixels from one scanline to the next: fixed. */
    period: g(3),
    /** The chromatic fringe's channel offset at the corners, in UV units. */
    fringe: tuned(0.0016, 0.0004, 0, 0.0008),
    /** How much the corners darken. */
    vignette: tuned(0.16, 0.14, 0.1, 0.2),
  },
  fixed: {
    /** No time term: the grade is the same under reduced motion (D14). */
    static: true,
  },
  notes: [
    'The composer the grade draws through (multisampling, tone mapping) is described in l9-selective-bloom.ts.',
    'The low tier has no grade (D13).',
  ],
});
