/** L1.3 ambient-glow, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createAmbientGlow } from './factory.ts';
import type { AmbientGlowProps } from './factory.ts';

export const meta = defineAsset<AmbientGlowProps>({
  id: 'l1-ambient-glow',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createAmbientGlow,
  // The preview adds eight lit stones so the light has something to show; the panel builds it without.
  props: { theme: 'dark', specimen: true },
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'low', position: [0, 1.6, 7.5], target: [0, 0, -1] },
    { name: 'behind', position: [2.5, 2.2, -8.5], target: [0, 0, 0] },
  ],
  // Lights cost none; the emissive floor is one call, the preview's specimen one more (the panel draws 1).
  budget: { calls: 2 },
  animated: true,
});
