/** L8.1 hover-reticle, as the registry and its asset prototype see it: the brackets round each kind it can point at. */
import { defineAsset } from '../../asset-meta.ts';
import { createHoverReticle } from './factory.ts';
import type { HoverReticleProps } from './factory.ts';
import { DEMO, DEMO_VIEWS, demoLocate } from './demo.ts';

export const meta = defineAsset<HoverReticleProps>({
  id: 'l8-hover-reticle',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createHoverReticle,
  props: { theme: 'dark', locate: demoLocate },
  // v2 (ticket 38, spec revision 3 D11): four kit voxels in hud.neon at the corners, today's 120 ms snap
  states: [
    { name: 'star', label: 'Hover on a star', state: { hover: DEMO.tool.id } },
    { name: 'need', label: 'Hover on a need', state: { hover: DEMO.need.id } },
    { name: 'cartouche', label: 'Hover on a cluster cartouche', state: { hover: DEMO.cluster.id } },
    { name: 'plate', label: 'Hover on a tier plate (its anchor)', state: { hover: DEMO.tier.id } },
    { name: 'light', label: 'Hover on a star, light theme', theme: 'light', state: { hover: DEMO.tool.id } },
  ],
  views: DEMO_VIEWS,
  // one instanced mesh of four kit voxels
  budget: { calls: 1 },
  // the snap is a 120 ms transient; at rest the brackets do not move
  animated: false,
});
