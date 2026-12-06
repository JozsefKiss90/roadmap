/**
 * L6.7 active: its tunable numbers (spec D12, D14 row L6.7, family M05), as data. The liveness
 * factory (src/assets/l6-liveness/factory.ts) draws the ring with these.
 *
 * What the redesign moves: the ring's emission at rest rises to the D12 index (rank 2), the running
 * head's gain comes down so the head peaks no higher than today's does. The tube is flat, as today
 * (no Fresnel term: D6 gives M05 only an edge-on boost of 0 to 0.5, and a boost would lift the ring
 * above its D12 range at the silhouette). The tilt, the tube, the precession and its 2 s period are
 * what they were.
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
    /**
     * The running head multiplies the rest scale by 1 + this × its trail (0 to 1). Today the head is
     * neon × (0.75 + 1.1) = 1.85. 0.68 keeps the crest at neon × 1.1 × 1.68 = 1.848, no higher than
     * today's (index 1.77, above every D12 range: a motion peak, reported for the panel balance). Amplitude only.
     */
    head: tuned(1.1, 0.68, 0.5, 1.1),
    /** D6 M05's Fresnel: an edge-on boost of 0.3 [0, 0.5]. 0: the ring is a flat tube, as today; a boost would lift its silhouette above its D12 range. */
    edgeOnBoost: p(0, 0, 0.5),
    /** How fast the trail falls behind the head: the exponent. Today's. */
    trail: g(6),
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
    'D12 index at rest: 1.05 (range 0.95 to 1.2). In motion the head peaks at neon × 1.848 (rest × 1.68), index 1.77; today\'s head is neon × 1.85.',
  ],
});
