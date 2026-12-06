/**
 * L2.1 tier-plate v5 (spec revision 3, D9; ticket 34): re-roled as the per-wedge pick and hover
 * surface. It draws nothing in any state; a tier's hover and focus light that tier's stack (L1.4)
 * and bar (L2.3) instead [designed: 34]. This file holds the tier light both of them follow: how far
 * a hover lights a tier (a focus lights it fully) and how long the light takes to settle.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-tier-plate',
  code: 'L2.1',
  family: 'M03',
  colours: {
    /** What a tier's light is: its lit dial blocks and stack cubes (D6 voxel.lit), drawn by L2.3 and L1.4. */
    light: 'voxelLit',
  },
  params: {
    /** [designed: 34] A hovered tier is lit this far (0 rest, 1 focused); the legend's Tier entry hovers every tier the same. */
    hoverLight: p(0.6, 0.4, 0.8),
    /** How long hover, focus and dim take to settle, in seconds (as v4). Instant under reduced motion. */
    settleS: g(0.35),
  },
  fixed: {
    rest: 'draws nothing in any state (no outline, no wash), and stays the tier\'s pick target [designed: 34]',
    dimmed: 'another tier focused: the wedge stays at rest; nothing dims [designed: 34]',
    bloom: 'none',
  },
  notes: [
    'v4 drew a gold outline of the wedge\'s top face when hovered or focused; spec revision 3 (D9) moves a tier\'s light to its stack and bar.',
    'The picking is v4\'s: eight tier meshes named "tier-plate T0" to "tier-plate T7", each with its tier in userData.id; the notes wedge is a mesh but no pick target.',
  ],
});
