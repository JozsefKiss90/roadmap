/** L0.2 far-starfield, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createFarStarfield } from './factory.ts';
import type { FarStarfieldProps } from './factory.ts';

export const meta = defineAsset<FarStarfieldProps>({
  id: 'l0-far-starfield',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createFarStarfield,
  props: { theme: 'dark', seed: 20261204, radii: [84, 72, 60] },
  // The spec's states are theme and tier; the tier is the page's switch (low tier: one shell).
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  // panel and orbit are the same camera a quarter turn apart: the shells slide between them.
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'orbit', position: [13.0, 10.32, 0], target: [0, 0, 0] },
    { name: 'horizon', position: [0, 0.4, 0], target: [3.5, 1.2, -10] },
  ],
  budget: { calls: 3 },
  animated: true,
});
