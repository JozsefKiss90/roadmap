/**
 * L6.8 idle (spec revision 3, D10; ticket 36): one dim tile.base tile lying beside the cube, on the
 * outward side, at the cube's foot [designed: 36]. It breathes in brightness with v1's 6 s period and
 * holds still under reduced motion. A single flat tile: no other mark has that form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-idle',
  code: 'L6.8',
  family: 'M05',
  colours: { tile: 'tileBase' },
  params: {
    /** The tile's edge, world units, and its height over its edge (the S0 flat tile) [designed: 36]. */
    size: p(0.034, 0.028, 0.042),
    yScale: g(0.3),
    /** How far out from the tool's centre it lies, over the cube's half edge [designed: 36]. */
    offset: p(2, 1.6, 2.6),
    /** Its emission at rest, and the breath in motion: low + gain × beat [designed: 36]. */
    rest: p(1.1, 0.8, 1.3),
    breathLow: p(0.55, 0.4, 0.7),
    breathGain: p(0.45, 0.2, 0.6),
    period: g(6),
  },
  fixed: { form: 'one dim flat tile beside the cube', blending: 'normal', bloom: 'all', kit: 'voxel' },
});
