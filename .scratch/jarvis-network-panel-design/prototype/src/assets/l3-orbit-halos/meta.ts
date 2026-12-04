/** L3.2 orbit-halos, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createOrbitHalos } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-orbit-halos',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createOrbitHalos,
  props: { theme: 'dark' },
  // The spec's only state is the theme; the dots follow it.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'rim', position: [3.2, 1.4, 7.4], target: [2.4, 0, 4.2] },
  ],
  budget: { calls: 1 },
  animated: true,
});
