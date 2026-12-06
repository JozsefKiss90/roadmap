/**
 * L6.6 in attention (spec revision 3, D10; ticket 36): four corner voxels at the cube's top
 * corners, pulsing with v1's 1.2 s period [designed: 36]. Each is a small tier.amber cube set just
 * out from a corner along its diagonal; on each beat they push further out and brighten. Under reduced
 * motion they hold still at rest. Four separate small cubes: no other mark has that form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l6-in-attention',
  code: 'L6.6',
  family: 'M05',
  colours: { corner: 'tierGoldEdge' },
  params: {
    /** A corner voxel's edge, world units [designed: 36]. */
    size: p(0.028, 0.027, 0.032),
    /** How far out from the tool's centre each corner sits, over the cube's half edge (1 = on the corner) [designed: 36]. */
    reach: p(1.35, 1.15, 1.6),
    /** The beat pushes them out by this share more, and their emission runs from low to low + gain [designed: 36]. */
    grow: p(0.18, 0.1, 0.3),
    pulseLow: p(0.6, 0.4, 0.8),
    pulseGain: p(0.6, 0.3, 0.9),
    /** The emission at rest (reduced motion) [designed: 36]. */
    rest: p(1, 0.8, 1.2),
    period: g(1.2),
  },
  fixed: { form: 'four corner voxels on the top corners', blending: 'normal', bloom: 'all', kit: 'voxel' },
});
