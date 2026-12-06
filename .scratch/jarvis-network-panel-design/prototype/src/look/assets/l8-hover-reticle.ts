/**
 * L8.1 hover-reticle, v2 (spec revision 3, D11; ticket 38): its tunable numbers, as data.
 *
 * Today's triggers and timing [G]: it shows round whatever the hover names (star, need, note, cluster
 * cartouche, tier plate), hides otherwise; on a new element it closes in from 1.8 times its size in
 * 120 ms, ease-out, sliding over from the last one; under reduced motion it is at rest at once.
 *
 * `[designed: 38]` the new form (D11: voxel-corner brackets): four small kit voxels in `hud.neon`, one
 * at each corner of a box laid out in screen pixels round the element (so it stays square and the same
 * size whatever the camera does, as v1). Each cube is turned to show its top and two sides, so it
 * reads as a lit voxel with the kit's face shades. One instanced mesh: one draw call.
 */
import { defineAssetLook, MATERIALS } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l8-hover-reticle',
  code: 'L8.1',
  family: 'M08',
  colours: {
    /** D6 hud.neon (D11). */
    voxel: 'hudIceNeon',
  },
  params: {
    /** Half the box, CSS px, by kind [G: v1's]. */
    halfPx: { tool: g(12), need: g(13), note: g(12), cluster: g(18), tier: g(34) },
    /** [designed: 38] each corner voxel's edge, CSS px (≥ 2 device px at DPR 1: AC-7). */
    voxelPx: p(4, 3, 5),
    /** The snap [G]: seconds, and how much wider it starts. */
    snapS: g(0.12),
    snapFrom: g(1.8),
    /** Opacity at rest [G: v1's dark value]. */
    opacity: p(0.95, 0.85, 1),
    /** [designed: 38] the cube's turn, degrees: about the screen's vertical, then tipped toward the viewer, so the top and two sides show. */
    yawDeg: g(45),
    tiltDeg: g(35.26),
    /**
     * The opacity the kit voxel set is built at: just under 1, so the kit makes its material
     * transparent with no depth write; the drawn opacity (`opacity`, eased by the snap) is set each frame.
     */
    buildOpacity: g(0.999),
    /** Draw order, over the scene, over the focus halo: M08's reticle order (materials.ts), its one source. */
    renderOrder: g(MATERIALS.M08.renderOrder.values.reticle),
  },
  fixed: {
    kit: 'voxel',
    layout: 'screen pixels round the element',
    depthTest: false,
    bloom: false,
  },
  notes: [
    '[designed: 38] The four cubes are instances of one kit voxel set: one draw call, as v1.',
    '[designed: 38] Light theme, low tier: the same voxels and colour (the scene is identical in both themes; D6).',
  ],
});
