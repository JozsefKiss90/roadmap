/** L1.2 galaxy-fog, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createGalaxyFog } from './factory.ts';
import type { GalaxyFogProps } from './factory.ts';

export const meta = defineAsset<GalaxyFogProps>({
  id: 'l1-galaxy-fog',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createGalaxyFog,
  props: { theme: 'dark' },
  // The spec's only state for the fog is the theme; the low tier (one card) is the page's switch.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 11.5, 0.01], target: [0, 0, 0] },
    { name: 'low', position: [0, 1.4, 8.5], target: [0, 0, -0.5] },
  ],
  // Two cards on the high tier, one on the low.
  budget: { calls: 2 },
  animated: true,
});
