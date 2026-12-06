/**
 * L3.4 galaxy-centre, v2 (spec revision 3, D8 and ruling R3; ticket 33): the centre of the direction
 * frame, ported from the S0 drawing `centreCore`: a translucent voxel step pyramid at the origin,
 * layers of 5 × 5, 3 × 3 and 1 × 1 cubes, each with its outline.
 *
 * The values are the frame's [S0]; the ranges are D4's for the lines (±0.25 px, ±0.1 alpha) and
 * D7's ±15 % for the crystal's size and alpha.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-galaxy-centre',
  code: 'L3.4',
  family: null,
  colours: {
    /** D6 crystal.tint: the cubes' faces. */
    face: 'crystalTint',
    /** D6 crystal.edge: the cube outlines. */
    edge: 'crystalEdge',
  },
  params: {
    /** The cube pitch, world units; each cube is drawn at `drawn` of it. */
    cube: p(0.07, 0.06, 0.08),
    drawn: p(0.96, 0.9, 1),
    /** The layers, bottom up: cubes a side. Fixed by D8 (5, 3, 1). */
    layers: { bottom: g(5), middle: g(3), top: g(1) },
    /** D8: crystal.tint at α 0.55. */
    faceAlpha: p(0.55, 0.47, 0.63),
    edges: {
      widthPx: p(1, 0.75, 1.25),
      /** R3: α 0.45 below and 0.95 at the top. */
      alphaBelow: p(0.45, 0.35, 0.55),
      alphaTop: p(0.95, 0.85, 1),
      /** The S0 outline's halo, and its emission (the kit's cubeEdges default and the S0 ink's 1.2). */
      haloAlpha: p(0.12, 0, 0.18),
      emission: p(1.2, 1, 1.4),
    },
  },
  fixed: {
    /** The cubes are translucent, so they write no depth (the kit's voxels below opacity 1). */
    depthWrite: false,
    bloom: false,
    pick: false,
  },
  notes: [
    'Family: none in D14 (ASSET_FAMILIES). Its colours are the crystal roles D6 gives to L4.1 and L3.4, so its look report states M04 (holographic obsidian) for the report\'s sake.',
    'One instanced voxel set (one draw) and one kit ink for the outlines (two draws). The mount point stays: an empty, named group at the origin with the reserved radius, beside the pyramid.',
    '[designed: 33] No states and no motion: hover, focus and dim leave the pyramid as it is (the frame shows it unchanged under a tool focus); reduced motion changes nothing.',
    '[designed: 33] Low tier: the same pyramid (no bloom on either tier). Light page theme: unchanged (D6 roles are the same in both themes).',
  ],
});
