/**
 * L6.4 faint, catalogued under Dim (spec revision 3, D10; ticket 36): the panel's rest state for a
 * catalogued tool, which the direction frame draws (it is captured under Dim): the small
 * voxel.catalogued cube at 0.026 and alpha 0.85 [S0]. Faint is smaller and more see-through than the
 * bare catalogued form (L6.3), as in v1. Under Hide it fades out, except the focused tool.
 *
 * Spec correction (D0: the frame wins): D10 had faint as "catalogued at 0.5 alpha", which would draw
 * the panel's rest darker than the frame. The frame's 0.026 at 0.85 is the Dim form, raised to 0.036 for AC-7's 2 px floor.
 */
import { defineAssetLook } from '../materials.ts';
import { p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-faint',
  code: 'L6.4',
  family: 'M05',
  colours: { fill: 'voxelCatalogued' },
  params: {
    /** The cube's edge, world units [S0 0.026, raised: 0.026 draws 1.5 device px at the rest camera, AC-7 asks 2] [designed: 36]. */
    size: p(0.036, 0.035, 0.04),
    /** Its alpha [S0 0.85]. */
    fillAlpha: p(0.85, 0.75, 0.95),
  },
  fixed: { bloom: 'none' },
});
