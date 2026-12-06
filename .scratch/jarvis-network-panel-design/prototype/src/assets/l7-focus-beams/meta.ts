/** L7.2 focus-beams, as the registry and its asset prototype see it: the neighbourhood of a focus in the mock dataset. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, MOCK_NODES, SAMPLE_CLUSTER, SAMPLE_NEED, SAMPLE_TOOL } from '../l7-serve-arcs/demo.ts';
import { createFocusBeams } from './factory.ts';
import type { FocusBeamsProps } from './factory.ts';

export const meta = defineAsset<FocusBeamsProps>({
  id: 'l7-focus-beams',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createFocusBeams,
  props: { theme: 'dark', neighbourhood: DEMO.neighbourhood, worldOf: DEMO.worldOf, nodes: MOCK_NODES },
  // v2 (ticket 38, spec revision 3 D11): one hop in tile.hot (W 1.25, solid, haloed), two hops in crystal.edge (W 1, dashed).
  states: [
    { name: 'tool', label: `An implemented star focused (${SAMPLE_TOOL}): one hop solid tile.hot, two hops dashed crystal.edge`, state: { focus: SAMPLE_TOOL } },
    { name: 'need', label: `A need focused (${SAMPLE_NEED}): the tools that serve it`, state: { focus: SAMPLE_NEED } },
    { name: 'cluster', label: `A cluster focused (${SAMPLE_CLUSTER})`, state: { focus: SAMPLE_CLUSTER } },
    { name: 'light', label: `A star focused, light theme (the same lines: D6)`, theme: 'light', state: { focus: SAMPLE_TOOL } },
  ],
  // Two line objects: the one-hop cores and halo, the two-hop cores (its halo pass, at alpha 0, is hidden).
  budget: { calls: 3 },
  animated: true,
});
