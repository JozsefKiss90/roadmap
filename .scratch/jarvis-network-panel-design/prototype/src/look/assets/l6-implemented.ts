/**
 * L6.1 implemented (spec revision 3, D10, D4; ticket 36): the frame's lit cube [S0], voxel.lit
 * with a voxel.edge outline. The brightest mark of the panel in rendered luminance (AC-8).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-implemented',
  code: 'L6.1',
  family: 'M05',
  colours: { fill: 'voxelLit', edge: 'voxelEdge' },
  params: {
    /** The cube's edge, world units [S0 0.075]. */
    size: p(0.075, 0.065, 0.085),
    /** The fill's alpha [S0: opaque]. */
    fillAlpha: g(1),
    /** The outline: D4 "Implemented voxel outline" [S0 W 1.25 px, α 0.95, halo 0.12], ±0.25 px and ±0.1 alpha. */
    outlineWidthPx: p(1.25, 1, 1.5),
    outlineAlpha: p(0.95, 0.85, 1),
    outlineHalo: p(0.12, 0, 0.18),
    /** The outline's emission over voxel.edge [S0 1.2]. */
    outlineEmission: p(1.2, 1, 1.4),
  },
});
