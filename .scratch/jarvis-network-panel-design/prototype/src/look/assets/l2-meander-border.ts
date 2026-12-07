/**
 * L2.2 meander-border v3, the wedge spokes (spec revision 3, D9 [S0]; ticket 34): along each wedge
 * boundary, the notes wedge's too, a run of flat voxel tiles, one every 0.13 world units from
 * r 84 to r 432; every fifth tile is hot and larger, the rest base. The numbers are the
 * direction frame's (`tileSpokes` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40); the placement is
 * src/assets/l2-meander-border/spokes.ts and the factory reads its sizes from here.
 *
 * v4 (the owner's recolour, 2026-12-07): the tiles were tile.base and tile.hot, a cyan close to the
 * catalogued tool cubes (voxel.catalogued); they are now spoke.base, an indigo-violet darker and bluer
 * than authority.core, and spoke.hot, a periwinkle-violet: the authority family, under the bands.
 */
import { defineAssetLook } from '../materials.ts';
import { p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-meander-border',
  code: 'L2.2',
  family: 'M03',
  colours: {
    /** D6 spoke.base: the run's tiles (the owner's recolour). */
    base: 'spokeBase',
    /** D6 spoke.hot: every fifth tile (the owner's recolour). */
    hot: 'spokeHot',
  },
  params: {
    /** A base tile's edge, world units [S0]. */
    baseSize: p(0.028, 0.024, 0.034),
    /** A hot tile's edge, world units [S0]. */
    hotSize: p(0.04, 0.034, 0.046),
    /** A tile's height over its edge: a flat tile [S0]. */
    yScale: p(0.3, 0.2, 0.4),
    /** Each tile's centre above the floor, world units [S0]. */
    y: p(0.006, 0.004, 0.008),
  },
  fixed: {
    kit: 'voxel (src/assets/kit/voxel.ts): one instanced draw call for every tile of every spoke',
    bloom: false,
    /** [designed: 34] The frame shows no state; the spokes hold still in every state: hover, focus (tier or tool), dim, both tiers. */
    states: 'none: the same at rest, hovered, focused and dimmed, on both tiers [designed: 34]',
    /** [designed: 34] Light theme: the scene is built in the scene theme (D11), and the D6 roles are the same in both themes. */
    light: 'the D6 roles, which are the same in both themes [designed: 34]',
  },
  notes: [
    'The registry keeps the name meander-border (D2: identities stay); v2 drew a Greek-key contour strip, which spec revision 3 removes.',
    'The run, its step and the hot cadence (every fifth tile, from the first) are the map\'s spacing, not look parameters: spokes.ts holds them.',
  ],
});
