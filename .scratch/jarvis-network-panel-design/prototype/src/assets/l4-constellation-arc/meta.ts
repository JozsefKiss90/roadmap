/** L4.2 constellation-arc, as the registry and its asset prototype see it: every cluster of the mock data. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { constellations, galaxyLayout, type MockData } from '../../layout/index.ts';
import { bandSectors } from './bands.ts';
import { createConstellationArc } from './factory.ts';
import type { ConstellationArcProps } from './factory.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);
const bands = bandSectors(layout.arcs, constellations(data, layout));
const clusterOf: Record<string, string> = {};
for (const m of [...data.tools, ...data.needs]) clusterOf[m.id] = m.cluster;

/** A cluster with many stars, so its band is easy to see brightened. */
const SHOWN = '7C';
const star = data.tools.find((t) => t.cluster === SHOWN)!.id;

export const meta = defineAsset<ConstellationArcProps>({
  id: 'l4-constellation-arc',
  // v3 (the owner's recolour, 2026-12-07): the brackets in bracket.amber; recolour 2 (the same day, still v3 in
  // review: one version up from the approval per change of look not yet approved) bracket.violet, a fifth of the bands dropped
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v2',
  factory: createConstellationArc,
  props: { theme: 'dark', bands, clusterOf },
  states: [
    { name: 'rest', label: 'At rest: the bracket arcs and end ticks of four bands in five, faint' },
    { name: 'focused', label: `Cluster ${SHOWN} focused: its brackets brighten`, state: { focus: SHOWN } },
    { name: 'star-focused', label: `A star of ${SHOWN} focused: its constellation brightens`, state: { focus: star } },
  ],
  budget: { calls: 2 },
  animated: false,
});
