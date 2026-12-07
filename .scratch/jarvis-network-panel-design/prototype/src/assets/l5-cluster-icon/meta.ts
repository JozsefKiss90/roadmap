/** L5.3 cluster-icon, as the registry and its asset prototype see it: one lit cluster of the mock data as a standalone icon. */
import { defineAsset } from '../../asset-meta.ts';
import type { CameraView } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { createClusterIcon } from './factory.ts';
import type { ClusterIconProps } from './factory.ts';

const data = mock as unknown as MockData;
/** A cluster the mock data lights (it holds an implemented tool), as L4.1's page shows. */
export const ICON_CLUSTER = clusterCartouches(data, galaxyLayout(data)).find((c) => c.id === '7C')!;

/** Close round a unit icon at the origin (L5.3 and L5.4). */
export const ICON_VIEWS: readonly CameraView[] = [
  { name: 'icon', position: [0, 1.25, 1.85], target: [0, 0, 0] },
  { name: 'top', position: [0, 2.3, 0.01], target: [0, 0, 0] },
  { name: 'side', position: [1.6, 0.35, 1.6], target: [0, 0, 0] },
];

export const meta = defineAsset<ClusterIconProps>({
  id: 'l5-cluster-icon',
  // v5 (recolour 2, 2026-12-07): L4.1's renderer, so the unlit icon follows its new roles;
  // recolour 3 (folded into the same unreviewed v5): the lit icon follows L4.1, no vertex nodes or specks
  // v6 (2026-12-07): L4.1 v6's renderer, so the icon is the master crystal, polished; approved by the owner the same day
  // v7 (2026-12-07, approved in advance): L4.1 v7's renderer, so the unlit icon rests brighter
  version: 'v7',
  status: 'approved',
  approvedVersion: 'v7',
  factory: createClusterIcon,
  props: { theme: 'dark', cluster: ICON_CLUSTER, lit: true },
  states: [
    { name: 'lit', label: 'Lit: the cluster holds an implemented tool' },
    { name: 'unlit', label: 'Unlit: no tool implemented', props: { lit: false } },
    { name: 'hover', label: 'Hover: the crystal brightens, its edges widen', state: { hover: ICON_CLUSTER.id } },
    { name: 'focused', label: 'Focused: one ring pulses out of its projector pad', state: { focus: ICON_CLUSTER.id } },
    { name: 'dimmed', label: 'Dimmed: another legend entry isolated', state: { isolate: 'tool' } },
  ],
  views: ICON_VIEWS,
  budget: { calls: 12 },
  animated: true,
});
