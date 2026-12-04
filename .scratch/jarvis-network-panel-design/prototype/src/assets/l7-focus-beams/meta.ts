/** L7.2 focus-beams, as the registry and its asset prototype see it: the neighbourhood of a focus in the mock dataset. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, MOCK_NODES, SAMPLE_CLUSTER, SAMPLE_NEED, SAMPLE_TOOL } from '../l7-serve-arcs/demo.ts';
import { createFocusBeams } from './factory.ts';
import type { FocusBeamsProps } from './factory.ts';

export const meta = defineAsset<FocusBeamsProps>({
  id: 'l7-focus-beams',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createFocusBeams,
  props: { theme: 'dark', neighbourhood: DEMO.neighbourhood, worldOf: DEMO.worldOf, nodes: MOCK_NODES },
  states: [
    { name: 'tool', label: `An implemented star focused (${SAMPLE_TOOL}): one-hop cyan, two-hop magenta`, state: { focus: SAMPLE_TOOL } },
    { name: 'need', label: `A need focused (${SAMPLE_NEED}): the tools that serve it`, state: { focus: SAMPLE_NEED } },
    { name: 'cluster', label: `A cluster focused (${SAMPLE_CLUSTER})`, state: { focus: SAMPLE_CLUSTER } },
  ],
  // One ribbon mesh per hop.
  budget: { calls: 2 },
  animated: true,
});
