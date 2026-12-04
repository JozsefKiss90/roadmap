/** L7.3 constellation-ribbons, as the registry and its asset prototype see it: every cross-referenced cluster pair of the mock dataset. */
import { defineAsset } from '../../asset-meta.ts';
import { DEMO, SAMPLE_CLUSTER, SAMPLE_TOOL } from '../l7-serve-arcs/demo.ts';
import { createConstellationRibbons } from './factory.ts';
import type { ConstellationRibbonsProps } from './factory.ts';
import { constellationRibbons, type RibbonData } from './ribbons.ts';

const ribbons = constellationRibbons(DEMO.data as unknown as RibbonData, DEMO.layout);
const tier = DEMO.data.clusters.find((c) => c.id === SAMPLE_CLUSTER)!.tier;

export const meta = defineAsset<ConstellationRibbonsProps>({
  id: 'l7-constellation-ribbons',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createConstellationRibbons,
  props: { theme: 'dark', ribbons },
  states: [
    { name: 'rest', label: `${ribbons.length} ribbons at rest, width by reference count` },
    { name: 'cluster', label: `Cluster ${SAMPLE_CLUSTER} focused: its ribbons brighten`, state: { focus: SAMPLE_CLUSTER } },
    { name: 'tool', label: `A star focused (${SAMPLE_TOOL}): the ribbons carrying its edges brighten`, state: { focus: SAMPLE_TOOL } },
    { name: 'tier', label: `Tier ${tier} focused: every ribbon with an end in it brightens`, state: { focus: tier } },
  ],
  budget: { calls: 1 },
  animated: true,
});
