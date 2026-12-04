/** L0.3 nebula-veils, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createNebulaVeils } from './factory.ts';
import type { NebulaVeilsProps } from './factory.ts';

export const meta = defineAsset<NebulaVeilsProps>({
  id: 'l0-nebula-veils',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createNebulaVeils,
  props: { theme: 'dark', distance: 74 },
  // The spec's only state is the theme; the low tier (the page's switch) turns the veils off.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'far-side', position: [0, 10.32, -13.0], target: [0, 0, 0] },
    { name: 'veils', position: [0, 0.4, 0], target: [0, -6, -10] },
  ],
  budget: { calls: 3 },
  animated: true,
});
