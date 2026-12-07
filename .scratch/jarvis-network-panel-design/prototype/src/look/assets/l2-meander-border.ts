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
 *
 * v5 (the owner's request of 2026-12-07): glass-like, slightly transparent tiles with a slight glow,
 * like the lit dial arcs (L2.3): the kit voxel's glass finish, on the bloom layer as a partial member.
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
    /** A hot tile's edge, world units [S0]; since v5 the hot tiles cross the authority bands in the band's own tile size, so only a hot tile off a band would take it. */
    hotSize: p(0.04, 0.034, 0.046),
    /** A tile's height over its edge: a flat tile [S0]. */
    yScale: p(0.3, 0.2, 0.4),
    /** Each tile's centre above the floor, world units [S0]. */
    y: p(0.006, 0.004, 0.008),
    /**
     * v5 (the owner's request of 2026-12-07: "glass-like and slightly transparent ... a slight glow
     * effect similar to that of the outer halo rings"): the kit voxel's glass finish. See-through faces,
     * crisp bright edges about edgePx wide, a glint on the top face.
     */
    glass: { body: p(0.42, 0.3, 0.6), edge: p(0.95, 0.8, 1), edgePx: p(1.1, 0.8, 2.2), edgeLift: p(0.4, 0.1, 0.6), sheen: p(0.6, 0.2, 0.9) },
    /**
     * The glow, as the lit dial's (L2.3): the tiles are a partial bloom member whose source pass draws
     * each in its own colour times this. The dial's own 3.4; the faces are see-through, so the glow comes mostly off the edges and stays slight.
     */
    bloomEmission: p(3.4, 1.5, 4.5),
  },
  fixed: {
    kit: 'voxel (src/assets/kit/voxel.ts): one instanced draw call for every tile of every spoke',
    bloom: 'every tile, a partial member: its own colour at bloomEmission in the source pass (v5; none until v4)',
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
