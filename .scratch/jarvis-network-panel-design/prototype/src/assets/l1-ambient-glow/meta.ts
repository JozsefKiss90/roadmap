/** L1.3 ambient-glow, as the registry and its asset prototype see it. v3 (ticket 33; spec revision 3, D8): the platform of the direction frame. */
import { defineAsset } from '../../asset-meta.ts';
import { createAmbientGlow } from './factory.ts';
import type { AmbientGlowProps } from './factory.ts';

export const meta = defineAsset<AmbientGlowProps>({
  id: 'l1-ambient-glow',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createAmbientGlow,
  props: { theme: 'dark' },
  // No states; the scene is painted the same in both themes (D6).
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'low', position: [0, 1.6, 7.5], target: [0, 0, -1] },
    { name: 'behind', position: [2.5, 2.2, -8.5], target: [0, 0, 0] },
  ],
  // the face and the guide rings' core (their halo pass, at alpha 0, is hidden)
  budget: { calls: 2 },
  animated: false,
});
