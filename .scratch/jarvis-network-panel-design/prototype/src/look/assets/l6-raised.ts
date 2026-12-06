/**
 * L6.2 raised (spec revision 3, D10; ticket 36): the thin stem from a raised tool down to the disc,
 * the frame's v1 stem redrawn in voxel.lit as a 1 px vector line at 0.4 alpha [designed: 36]. The
 * lift (LIFT 0.26) is the layout's and is unchanged.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-raised',
  code: 'L6.2',
  family: 'M05',
  alsoFamily: 'M06',
  colours: { stem: 'voxelLit' },
  params: {
    /** The stem's width, CSS px, and its alpha [designed: 36, the spec's D10 values]. */
    stemWidthPx: p(1, 1, 1.25),
    stemAlpha: p(0.4, 0.3, 0.5),
    /** No halo: the stem stays out of the bloom (D5 lists it among no members). */
    stemHalo: g(0),
  },
  fixed: { blending: 'normal', depthWrite: false, bloom: 'none', kit: 'lines' },
  notes: ['The lift (LIFT 0.26) is the layout\'s and is unchanged.'],
});
