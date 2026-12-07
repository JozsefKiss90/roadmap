/**
 * L3.1 authority-rings v3 (spec revision 3, D9 [S0]; ticket 34): the three guide rings as bands of
 * flat violet voxel tiles, three, two and one rows from the centre outward, the strength falling
 * with them. No markers, no lines (owner ruling).
 *
 * v4 (the owner's request of 2026-12-07): glass-like, slightly transparent tiles with a slight glow,
 * like the lit dial arcs (L2.3): the kit voxel's glass finish, on the bloom layer as a partial member. The numbers are the direction frame's
 * (`rings` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40); the factory (src/assets/l3-authority-rings/factory.ts)
 * and its placement (tiles.ts) read them from here.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-authority-rings',
  code: 'L3.1',
  family: 'M03',
  colours: {
    /** D6: the middle row of each band. */
    core: 'authorityCore',
    /** D6: the edge rows. */
    edge: 'authorityEdge',
  },
  params: {
    /** D9's table, inner ring outward: tile rows (fixed by the map's authority order) and strength [S0]. */
    band160: { rows: g(3), strength: p(1, 0.9, 1) },
    band280: { rows: g(2), strength: p(0.8, 0.7, 0.9) },
    band360: { rows: g(1), strength: p(0.62, 0.5, 0.72) },
    /** A strength-1 tile's edge, world units: each tile is this × (0.7 + 0.3 × strength) [S0]. */
    tile: p(0.05, 0.04, 0.06),
    /** The row and arc pitch, world units [S0]. */
    pitch: p(0.066, 0.06, 0.072),
    /** A tile's height over its edge: a flat tile [S0]. */
    yScale: p(0.3, 0.2, 0.4),
    /** v3's alpha (translucent, no depth write) [S0]; since v4 the faces take glass.body and the edges glass.edge. */
    alpha: p(0.9, 0.8, 1),
    /**
     * v4 (the owner's request of 2026-12-07: "glass-like and slightly transparent ... a slight glow
     * effect similar to that of the outer halo rings"): the kit voxel's glass finish. See-through faces,
     * crisp bright edges about edgePx wide, a glint on the top face.
     */
    glass: { body: p(0.34, 0.3, 0.6), edge: p(0.85, 0.75, 1), edgePx: p(0.9, 0.8, 2.2), edgeLift: p(0.15, 0.1, 0.6), sheen: p(0.6, 0.2, 0.9) },
    /**
     * The glow, as the lit dial's (L2.3): the tiles are a partial bloom member whose source pass draws
     * each in its own colour times this. The dial's own 3.4; the faces are see-through, so the glow comes mostly off the edges and stays slight.
     */
    bloomEmission: p(3.4, 1.5, 4.5),
    /** A tile's centre above the floor, as a share of its edge, plus a lift that keeps it off y = 0 [S0]. */
    rise: p(0.15, 0.1, 0.2),
    lift: p(0.002, 0.001, 0.004),
  },
  fixed: {
    kit: 'voxel (src/assets/kit/voxel.ts): one instanced draw call for every tile',
    bloom: 'every tile, a partial member: its own colour at bloomEmission in the source pass (v4; no glow until v3, owner ruling)',
    depthWrite: false,
    /** [designed: 34] The frame shows no state; the bands hold still in every state: hover, focus (tier or tool), dim, both tiers. */
    states: 'none: the same at rest, hovered, focused and dimmed, on both tiers [designed: 34]',
    /** [designed: 34] Light theme: the scene is built in the scene theme (D11), and the D6 roles are the same in both themes. */
    light: 'the D6 roles, which are the same in both themes [designed: 34]',
  },
  notes: [
    'A tile is skipped where a spoke passes: its angular distance from a wedge boundary times its radius is under 0.9 pitch (D9).',
    'v2 drew the rings as weighted lavender vector lines with a groove and a degree scale; spec revision 3 replaces that drawing (D2, D9).',
  ],
});
