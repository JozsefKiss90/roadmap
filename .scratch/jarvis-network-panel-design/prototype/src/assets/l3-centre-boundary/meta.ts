/** L3.3 centre-boundary, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createCentreBoundary } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-centre-boundary',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createCentreBoundary,
  props: { theme: 'dark' },
  // The spec gives it no states; the theme is the only thing that changes it.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'close', position: [0, 1.6, 2.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 3.2, 0.01], target: [0, 0, 0] },
  ],
  // two draws of one geometry: the line's cores and their halo (redesign spec D9, D18)
  budget: { calls: 2 },
  animated: false,
});
