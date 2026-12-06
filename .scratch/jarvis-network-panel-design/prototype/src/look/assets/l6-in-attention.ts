/**
 * L6.6 in-attention: its tunable numbers (spec D12, D14 row L6.6, family M05), as data. The
 * liveness factory (src/assets/l6-liveness/factory.ts) draws the brackets with these.
 *
 * What the redesign moves: the brackets' emission at rest rises to the D12 index (rank 2, above the
 * implemented star), the pulse's amplitude narrows so its peak stays where today's is, and the edge
 * is sharpened: a crisp contour of a fixed width on screen round each bracket, over a fill that is
 * part see-through. On screen the colour is scaled so its largest channel is 1 (it stays the
 * attention pink-red instead of clipping toward magenta); the bloom source takes the whole emission.
 * Arm, width, the outward spring and the 1.2 s period are what they were.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-in-attention',
  code: 'L6.6',
  family: 'M05',
  colours: { bracket: 'statusAttention' },
  params: {
    /**
     * The brackets at rest (reduced motion): the neon level × 1 today, an index of 0.72. D12
     * "Attention brackets" 0.95 to 1.2: a scale of 1.312 to 1.657. Taken near the low end: the
     * saturated pink-red clips and drifts toward magenta as it rises.
     */
    rest: emit('neon', p(1.32, 1.312, 1.657)),
    /** In motion the emission is rest × (low + gain × beat), beat 0 to 1: 0.55 and 0.9 today (0.55 to 1.45). Amplitude only. */
    pulseLow: tuned(0.55, 0.6, 0.4, 0.8),
    pulseGain: tuned(0.9, 0.5, 0.3, 0.9),
    /** The crisp contour round each bracket: its core width from the bracket's edge inward, and its falloff, in CSS px. This piece's own. */
    contourPx: p(1.0, 1.0, 2.0),
    contourFeatherPx: p(0.75, 0.5, 1.5),
    /**
     * The alpha of the bracket's face inside its contour (1 today: a flat slab). This piece's own.
     * 0.65: at 0.42 a bracket lying over a neighbouring star let the star through and read near-white.
     */
    fill: tuned(1, 0.65, 0.25, 1),
    /** The outward spring on each beat, as a share of the size. Today's. */
    grow: g(0.16),
    /** The pulse's period in seconds (LIVE_FORM). Today's. */
    period: g(1.2),
    /** The bracket's arm and width, in units of its half-box (the geometry). Today's. */
    arm: g(0.42),
    width: g(0.11),
  },
  fixed: {
    form: 'four corner brackets, facing the camera',
    blending: 'normal',
    bloom: 'all',
  },
  notes: [
    'D12 index at rest: 0.96 (range 0.95 to 1.2). In motion the contour runs from 0.57 to 1.05 of the index scale (rest × 0.6 to rest × 1.1), which is neon × 0.79 to neon × 1.45: today\'s peak, neon × 1.45.',
  ],
});
