/** L3.1 authority-rings, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createAuthorityRings } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-authority-rings',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createAuthorityRings,
  props: { theme: 'dark' },
  // The spec's states: at rest, and faded under focus (a tier or a node).
  states: [
    { name: 'rest', label: 'At rest' },
    { name: 'focus-tier', label: 'Faded: a tier in focus', state: { focus: 'T3' } },
    { name: 'focus-node', label: 'Faded: a tool in focus', state: { focus: 'tool:autoresearch' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'scale', position: [1.2, 1.3, 4.6], target: [0.6, 0, 2.6] },
  ],
  // two draws of one geometry: the line's cores and their halo (redesign spec D9, D18)
  budget: { calls: 2 },
  animated: false,
});
