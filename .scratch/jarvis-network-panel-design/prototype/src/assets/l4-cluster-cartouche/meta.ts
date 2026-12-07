/** L4.1 cluster-cartouche, as the registry and its asset prototype see it: every cluster of the mock data. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { createClusterCartouche } from './factory.ts';
import type { ClusterCartoucheProps } from './factory.ts';
import { litClusters, mockStatusOf } from './lit.ts';

const data = mock as unknown as MockData & { mock: { status: Record<string, string> } };
const cartouches = clusterCartouches(data, galaxyLayout(data));
const lit = litClusters(data, mockStatusOf(data));
const clusterOf: Record<string, string> = {};
for (const m of [...data.tools, ...data.needs]) clusterOf[m.id] = m.cluster;

/** A lit cluster, shown hovered and focused; and a tier, focused to dim the rest. */
const SHOWN = '7C';
const at = cartouches.find((c) => c.id === SHOWN)!.world;

export const meta = defineAsset<ClusterCartoucheProps>({
  id: 'l4-cluster-cartouche',
  // v5 (recolour 2, the owner's second request, 2026-12-07): the unlit crystal in roles of its own, deeper and more saturated;
  // recolour 3 (the third, the same day, folded into the same unreviewed v5): the lit crystal draws no vertex nodes or specks
  // v6 (the owner's request, 2026-12-07: sharp edges, shiny surfaces, a slight glow; one master crystal for every gem),
  // approved by the owner the same day; v7 (the owner's request, the same day, approved in advance): unlit crystals rest as bright as a hovered one
  version: 'v7',
  status: 'approved',
  approvedVersion: 'v7',
  factory: createClusterCartouche,
  props: { theme: 'dark', cartouches, lit, clusterOf },
  states: [
    { name: 'lit', label: 'Lit: clusters with an implemented tool (mock data)' },
    { name: 'unlit', label: 'Unlit: no tool implemented, every crystal small and dim-edged', props: { lit: [] } },
    { name: 'hover', label: `Hover on ${SHOWN}`, state: { hover: SHOWN } },
    { name: 'focused', label: `Focused on ${SHOWN}: one ring pulses out of its projector pad`, state: { focus: SHOWN } },
    { name: 'dimmed', label: 'Dimmed: tier T3 focused, other tiers recede', state: { focus: 'T3' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'rim', position: [at[0] * 1.45, 1.6, at[2] * 1.45], target: [at[0], 0, at[2]], fov: 40 },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
  ],
  budget: { calls: 12 },
  animated: true,
});
