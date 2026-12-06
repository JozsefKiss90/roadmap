/**
 * L6.3 catalogued, the bare status (spec revision 3, D10; ticket 36). The panel never draws it (its
 * Catalogued control is Dim or Hide); the asset pages and the legend do. A solid voxel.catalogued
 * cube, larger than the faint one under Dim and well under the implemented cube, with no outline
 * [designed: 36]. The frame's own catalogued drawing is the panel's Dim, so it is L6.4 faint's form.
 */
import { defineAssetLook } from '../materials.ts';
import { p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-catalogued',
  code: 'L6.3',
  family: 'M05',
  colours: { fill: 'voxelCatalogued' },
  params: {
    /** The cube's edge, world units [designed: 36]. */
    size: p(0.046, 0.042, 0.052),
    /** Its alpha [designed: 36]. */
    fillAlpha: p(1, 0.9, 1),
  },
  fixed: { bloom: 'none' },
});
