/**
 * L6.7 active: its tunable numbers (spec D12, D14 row L6.7, family M05), as data. The liveness
 * factory (src/assets/l6-liveness/factory.ts) draws the ring with these.
 *
 * What the redesign moves: the ring's emission at rest rises to the D12 index (rank 2), the running
 * head's gain comes down so the head peaks near where today's does, and the tube falls off toward its
 * silhouette so it reads as a line with a core. The tilt, the tube, the precession and its 2 s
 * period are what they were.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-active',
  code: 'L6.7',
  family: 'M05',
  colours: { ring: 'statusActive' },
  params: {
    /**
     * The ring away from its head, which is all of it at rest (reduced motion): neon × 0.75 today,
     * an index of 0.72. D12 "Active ring" 0.95 to 1.2: a scale of 0.992 to 1.252; 1.1 gives 1.05.
     */
    rest: emit('neon', p(1.1, 0.992, 1.252)),
    /** The running head adds this times its trail (0 to 1) to the scale: 1.1 today (a head of neon × 1.85). Amplitude only. */
    head: tuned(1.1, 0.75, 0.5, 1.1),
    /** How fast the trail falls behind the head: the exponent. Today's. */
    trail: g(6),
    /** How far the tube's alpha falls toward its silhouette away from the head (0 is today's flat tube; the head keeps the whole tube), and the falloff's exponent. This piece's own. */
    rimFade: tuned(0, 0.7, 0, 0.8),
    rimPower: p(1.5, 1, 3),
    /** The precession's period in seconds (LIVE_FORM). Today's. */
    period: g(2),
    /** The ring's lean from the vertical, in radians, and its tube's radius over the ring's. The geometry: today's. */
    tilt: g(1.05),
    tube: g(0.045),
  },
  fixed: {
    form: 'a tilted ring with a running head',
    blending: 'normal',
    bloom: 'all',
  },
  notes: [
    'D12 index at rest: 1.05 (range 0.95 to 1.2). In motion the head peaks at neon × 1.93 (rest × 1.75); today\'s head is neon × 1.85.',
  ],
});
