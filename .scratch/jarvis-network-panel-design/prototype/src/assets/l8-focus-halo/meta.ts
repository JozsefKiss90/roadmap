/** L8.2 focus-halo, as the registry and its asset prototype see it: the halo round each kind that can hold the focus. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, DEMO_VIEWS, demoLocate } from '../l8-hover-reticle/demo.ts';
import { createFocusHalo } from './factory.ts';
import type { FocusHaloProps } from './factory.ts';

export const meta = defineAsset<FocusHaloProps>({
  id: 'l8-focus-halo',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createFocusHalo,
  props: { theme: 'dark', locate: demoLocate },
  states: [
    { name: 'star', label: 'Focus on a star', state: { focus: DEMO.tool.id } },
    { name: 'need', label: 'Focus on a need', state: { focus: DEMO.need.id } },
    { name: 'cartouche', label: 'Focus on a cluster cartouche', state: { focus: DEMO.cluster.id } },
    { name: 'light', label: 'Focus on a star, light theme', theme: 'light', state: { focus: DEMO.tool.id } },
  ],
  views: DEMO_VIEWS,
  budget: { calls: 1 },
  animated: true,
});
