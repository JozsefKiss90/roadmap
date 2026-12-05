/**
 * L9.1 selective-bloom: its numbers from the redesign's post-processing table (spec D13), as data.
 * Each is what the effect draws with today, beside the value the spec proposes and the range it
 * may be tuned in.
 *
 * The effect (src/effects/l9-selective-bloom/effect.ts, v2, in review) draws with the proposed values,
 * so the restyled assets are judged under the redesign's post chain; the post step (D17, step 10) tunes
 * them in their ranges once the bloom's members are final. `today` is v1's value, which look.bloom
 * still holds (src/look/assets.test.ts).
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l9-selective-bloom',
  code: 'L9.1',
  family: null,
  colours: {},
  params: {
    /** Bloom intensity: look.bloom.intensity today. */
    intensity: tuned(1.6, 0.9, 0.6, 1.2),
    /** The luminance threshold: look.bloom.threshold today. */
    threshold: tuned(0.5, 0.62, 0.5, 0.75),
    /** The threshold's smoothing: look.bloom.smoothing today. */
    smoothing: tuned(0.15, 0.08, 0.05, 0.15),
    /** The bloom source's size over the frame's: kept at a half; 1.0 only if the frame budget allows. */
    sourceScale: tuned(0.5, 0.5, 0.5, 1.0),
    /** The mipmap blur's radius. D13 writes "default" for today: postprocessing 6.39's is 0.85. */
    blurRadius: tuned(0.85, 0.45, 0.3, 0.6),
    /** The mipmap blur's levels: postprocessing's default, which D13 leaves as it is. */
    blurLevels: g(8),
    /** The composer's multisampling on WebGL2 (src/meta/effects.ts), which both L9 effects draw through: fixed. */
    composerMsaa: g(4),
  },
  fixed: {
    /** The renderer's tone mapping: none, fixed. */
    toneMapping: 'none',
    /** The bloom blurs through mipmaps, as today. */
    mipmapBlur: true,
  },
  notes: [
    'The bloom source stays the bloom layer alone, with userData.bloomSource for an object that blooms in part; the redesign adds the L4.1 gem edges as members and removes none (D13).',
    'The low tier has no bloom (D13).',
  ],
});
