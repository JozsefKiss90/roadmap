/**
 * L6.6 in-attention, as the registry and its asset prototype see it. The factory is the liveness
 * overlays' (src/assets/l6-liveness/): one InstancedMesh of corner voxels. The page draws it on the
 * tool star's demo constellation, with the star under it for context, then all three overlays.
 */
import { defineAsset } from '../../asset-meta.ts';
import { createLiveness } from '../l6-liveness/factory.ts';
import type { LivenessProps } from '../l6-liveness/factory.ts';
import { DEMO_LIVE_STARS, LIVE_VIEWS, liveStates } from '../l6-liveness/demo.ts';

export const meta = defineAsset<LivenessProps>({
  id: 'l6-in-attention',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createLiveness,
  props: { theme: 'dark', stars: DEMO_LIVE_STARS, kinds: ['attention'], withStars: true },
  states: liveStates('attention'),
  views: LIVE_VIEWS,
  // The mark itself is 1 instanced call (all the meta prototype draws for it). The page adds the
  // voxels under it (1) and their outline (2) and, in the line-up, gate and mock states, the other two marks (1 each).
  budget: { calls: 6 },
  animated: true,
});
