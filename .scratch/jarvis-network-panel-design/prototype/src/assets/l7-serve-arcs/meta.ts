/** L7.1 serve-arcs, as the registry and its asset prototype see it: the mock dataset's serve edges. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, MOCK_NODES, SAMPLE_TOOL } from './demo.ts';
import { createServeArcs } from './factory.ts';
import type { ServeArcsProps } from './factory.ts';

export const meta = defineAsset<ServeArcsProps>({
  id: 'l7-serve-arcs',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createServeArcs,
  props: { theme: 'dark', pairs: DEMO.serveEdges, worldOf: DEMO.worldOf, nodes: MOCK_NODES },
  states: [
    { name: 'base', label: 'Every serve edge of an implemented tool, at rest' },
    { name: 'focused', label: `A star focused (${SAMPLE_TOOL}): the arcs dim`, state: { focus: SAMPLE_TOOL } },
  ],
  // Every arc is a strand of one ribbon mesh.
  budget: { calls: 1 },
  animated: true,
});
