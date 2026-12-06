/**
 * L6.5 retired (spec revision 3, D10; ticket 36): an unlit grey hollow cube outline with no fill
 * [designed: 36]. The cube is as large as v1's retired star (2.4 / 3.2 of the implemented one), its
 * twelve edges a 1 px vector line in structure.dim, with no halo and out of the bloom. It is the only
 * hollow tool form, so it reads apart from the filled cubes with colour removed.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-retired',
  code: 'L6.5',
  family: 'M05',
  colours: { outline: 'structureDim' },
  params: {
    /** The hollow cube's edge, world units [designed: 36]. */
    size: p(0.056, 0.045, 0.065),
    /** Its outline, CSS px and alpha [designed: 36]. */
    outlineWidthPx: p(1, 1, 1.25),
    outlineAlpha: p(0.9, 0.6, 1),
    outlineHalo: g(0),
    /** The outline's emission over structure.dim, so the grey reads over the platform [designed: 36]. */
    outlineEmission: p(1.4, 1, 1.8),
  },
  fixed: { bloom: 'none', kit: 'voxel outline (lines)' },
});
