/**
 * L6.8 idle: its tunable numbers (spec D12, D14 row L6.8, family M05), as data. The liveness
 * factory (src/assets/l6-liveness/factory.ts) draws the halo with these.
 *
 * What the redesign may move: the halo's alpha only (D14: 0.7 k → 0.55 k, in 0.4 to 0.7). It is kept
 * at 0.7, the top of that range: D12 asks the halo for more light than 0.7 gives, and at the panel's
 * scale the halo is already hard to see behind its star. Its profile keeps more of its light outside
 * the star and fades to nothing at the rim without an edge. It stays a soft additive disc at the glow level, breathing over 6 s.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-idle',
  code: 'L6.8',
  family: 'M05',
  colours: { halo: 'statusIdle' },
  params: {
    /** The halo's alpha at its centre, before the breath's factor k. D14 proposes 0.55 in [0.4, 0.7]; taken at 0.7, the nearest the range comes to D12's index. */
    alpha: tuned(0.7, 0.7, 0.4, 0.7),
    /** The halo's emission: the glow level. Today's. */
    glow: emit('glow', g(1)),
    /** k at rest (reduced motion). Today's. */
    restK: g(0.8),
    /** k in motion: low + gain × beat, beat 0 to 1 (0.55 to 1). Today's. */
    breathLow: g(0.55),
    breathGain: g(0.45),
    /**
     * The disc's falloff from its centre. Today (1 − d) to the power 1.6: a peak at the centre and
     * little light outside the star. Now (1 − d²) to this power: the same centre value (the D12
     * peak), more light in the outer half, round the star where it can be seen at the panel's scale,
     * and a zero slope at the rim, so the disc has no edge and two overlapping halos show no circle
     * (fix round 2: (1 − d) to 0.9 read as a hard-rimmed coin). This piece's own range: 1.5 (flatter)
     * to 3 (as concentrated as today's at mid radius).
     */
    falloff: p(2, 1.5, 3),
    /** What today's profile is: (1 − d) to this power. */
    falloffToday: g(1.6),
    /** D6 M05's Fresnel: an edge-on boost of 0.3 [0, 0.5]. 0: the halo is a flat billboard facing the camera; it has no edge-on. */
    edgeOnBoost: p(0, 0, 0.5),
    /** The swell with the breath, as a share of the size. Today's. */
    grow: g(0.12),
    /** The breath's period in seconds (LIVE_FORM). Today's. */
    period: g(6),
  },
  fixed: {
    form: 'a soft filled disc behind the star, facing the camera',
    blending: 'additive',
    bloom: 'all',
  },
  notes: [
    'D12 "Idle halo" asks 0.22 to 0.4. At the glow level on statusIdle with k = 0.8 at rest, alpha 0.4 to 0.7 gives 0.10 to 0.18: the range cannot be reached inside D14\'s alpha.',
  ],
});
