/** L7.1 serve-arcs, as the registry and its asset prototype see it: the mock dataset's serve edges, for a hover or a focus. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, MOCK_NODES, SAMPLE_TOOL } from './demo.ts';
import { createServeArcs } from './factory.ts';
import type { ServeArcsProps } from './factory.ts';

const clusterOf = (id: string) => DEMO.data.tools.find((t) => t.id === id)?.cluster ?? null;
// a need an implemented tool serves, and that tool's cluster (the L7 samples N23 and 2E have no implemented server)
const [SERVER, SERVED_NEED] = DEMO.serveEdges(MOCK_NODES)[0]!;
const SERVED_CLUSTER = clusterOf(SERVER)!;

export const meta = defineAsset<ServeArcsProps>({
  id: 'l7-serve-arcs',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createServeArcs,
  props: { theme: 'dark', pairs: DEMO.serveEdges, worldOf: DEMO.worldOf, nodes: MOCK_NODES, clusterOf },
  // v2 (ticket 38): none at rest (spec revision 3, D11); the hovered or focused element's arcs only, in need.wire.
  // A rest state is not listed: it draws nothing, by design (the composed panel's coherence check holds it).
  states: [
    { name: 'hover-tool', label: `A star hovered (${SAMPLE_TOOL}): its own serve arcs`, state: { hover: SAMPLE_TOOL } },
    { name: 'focus-need', label: `A need focused (${SERVED_NEED}): the arcs of the tools that serve it`, state: { focus: SERVED_NEED } },
    { name: 'focus-cluster', label: `A cluster focused (${SERVED_CLUSTER}): its member tools' arcs`, state: { focus: SERVED_CLUSTER } },
    { name: 'light', label: 'A star hovered, light theme (the same lines: D6)', theme: 'light', state: { hover: SAMPLE_TOOL } },
  ],
  // One line object of look.lines: its cores and its halo.
  budget: { calls: 2 },
  animated: false,
});
