/** L8.2 focus-halo, as the registry and its asset prototype see it: the halo round each kind that can hold the focus. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, DEMO_VIEWS, demoLocate } from '../l8-hover-reticle/demo.ts';
import { createFocusHalo } from './factory.ts';
import type { FocusHaloProps } from './factory.ts';

export const meta = defineAsset<FocusHaloProps>({
  id: 'l8-focus-halo',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createFocusHalo,
  props: { theme: 'dark', locate: demoLocate },
  // v2 (ticket 38, spec revision 3 D11): a pixel-stepped ring in tile.hot, today's slow turn
  states: [
    { name: 'star', label: 'Focus on a star', state: { focus: DEMO.tool.id } },
    { name: 'need', label: 'Focus on a need', state: { focus: DEMO.need.id } },
    { name: 'cartouche', label: 'Focus on a cluster cartouche', state: { focus: DEMO.cluster.id } },
    { name: 'light', label: 'Focus on a star, light theme', theme: 'light', state: { focus: DEMO.tool.id } },
  ],
  views: DEMO_VIEWS,
  // one line object of look.lines: its cores and its halo
  budget: { calls: 2 },
  animated: true,
});
