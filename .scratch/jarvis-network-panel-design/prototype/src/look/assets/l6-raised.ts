/**
 * L6.2 raised: an implemented star lifted onto its light pillar (spec D12 rank 2, D14 row L6.2). The
 * star itself is L6.1's; this entry's own drawing is the pillar, which becomes a hairline signal
 * path: the same width, a lower alpha.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-raised',
  code: 'L6.2',
  family: 'M05',
  alsoFamily: 'M06',
  colours: { pillar: 'toolGreenBeam', edge: 'toolGreenEdge' },
  params: {
    /** The pillar's alpha over today's (D14: x0.8 in 0.6 to 1.0). */
    pillarAlpha: tuned(1, 0.8, 0.6, 1.0),
    /** The pillar's light: the glow level, as today. */
    pillar: emit('glow', g(1)),
    /** Its width in world units: unchanged. */
    pillarWidth: g(0.012),
    /** Its profile up the pillar, as today: `foot` at the plane falling to `top` under the star, plus `cap` over the last tenth. */
    foot: g(0.95),
    top: g(0.2),
    cap: g(0.6),
    /** The shimmer's amplitude (high tier, full motion only): kept. */
    shimmer: g(0.18),
  },
  fixed: { blending: 'additive', depthWrite: false, bloom: 'all' },
  notes: ['The lift (LIFT 0.26) is the layout\'s and is unchanged.'],
});
