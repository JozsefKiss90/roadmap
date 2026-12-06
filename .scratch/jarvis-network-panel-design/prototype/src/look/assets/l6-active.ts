/**
 * L6.7 active (spec revision 3, D10; ticket 36): a flat ring of small tile.hot tiles orbiting the
 * cube at its middle, one turn per v1's 2 s period [designed: 36]. Under reduced motion the ring
 * holds still. A ring of flat tiles round the tool: no other mark has that form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-active',
  code: 'L6.7',
  family: 'M05',
  colours: { tile: 'tileHot' },
  params: {
    /** How many tiles make the ring [designed: 36]. */
    tiles: p(8, 6, 10),
    /** A tile's edge, world units, and its height over its edge (the S0 flat tile, 0.3) [designed: 36]. */
    size: p(0.031, 0.03, 0.036),
    yScale: g(0.3),
    /** The ring's radius over the cube's half edge [designed: 36]. */
    radius: p(2.1, 1.8, 2.6),
    /** The tiles' emission [designed: 36]. */
    rest: p(1, 0.8, 1.2),
    period: g(2),
  },
  fixed: { form: 'a flat ring of tiles orbiting the cube', blending: 'normal', bloom: 'all', kit: 'voxel' },
});
