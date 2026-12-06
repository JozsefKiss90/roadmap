/**
 * L1.2 galaxy-fog: its numbers from the redesign (spec D13 "Transparency stacking", D14 "L1
 * Atmosphere", D12 rank 7), as data. The factory (src/assets/l1-galaxy-fog/factory.ts) draws with
 * these.
 *
 * The broad violet haze becomes a faint radial depth gradient: the same cards, the same density
 * profile (zero inside the reserved centre), a third of v1's opacity, in the void's deep violet
 * lifted a little toward the electric violet.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l1-galaxy-fog',
  code: 'L1.2',
  family: 'M01',
  colours: {
    /** The fog's colour is `deep` mixed toward `lift` by params.liftShare. */
    deep: 'cyberVoidViolet',
    lift: 'cyberViolet',
  },
  params: {
    /** D13 and D14: uOpacity 0.3 -> 0.1, in 0.05 to 0.15. */
    opacity: tuned(0.3, 0.09, 0.05, 0.15),
    /** D14: "cyberVoidViolet mixed 30% with cyberViolet". */
    liftShare: p(0.3),
    /** The haze's noise holds the density between this floor and 1: today's. */
    hazeFloor: g(0.45),
    /** The cards on the high tier and on the low: today's (D13: the count does not grow). */
    cardsHigh: g(2),
    cardsLow: g(1),
  },
  fixed: {
    /** density.ts FOG_PROFILE and the 12 s breath are untouched. */
    densityProfileUnchanged: true,
  },
  notes: [
    'Normal blending, depthWrite off, never on the bloom layer, as today.',
    'The light theme draws the same opacity as the dark one: the scene is painted in one theme (D11).',
  ],
});
