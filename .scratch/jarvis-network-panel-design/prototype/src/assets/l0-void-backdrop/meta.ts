/** L0.1 void-backdrop, as the registry and its asset prototype see it. v3 (ticket 33; spec revision 3, D8): the void over the far ground grid. */
import { defineAsset } from '../../asset-meta.ts';
import { createVoidBackdrop } from './factory.ts';
import type { VoidBackdropProps } from './factory.ts';

export const meta = defineAsset<VoidBackdropProps>({
  id: 'l0-void-backdrop',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createVoidBackdrop,
  props: { theme: 'dark', radius: 90 },
  // The spec's only state for the void is the theme.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'horizon', position: [0, 0.4, 0], target: [3.5, 1.2, -10] },
    { name: 'zenith', position: [0, 0.01, 0], target: [0, 10, -0.01] },
    // the panel's camera at its shallowest polar angle (1.2 rad) and at its top-down limit (0.18 rad)
    { name: 'shallow', position: [0, 6.02, 15.47], target: [0, 0, 0], fov: 30 },
    { name: 'top-down', position: [0, 16.33, 2.97], target: [0, 0, 0], fov: 30 },
  ],
  budget: { calls: 1 },
  // v3 is still at rest: only the reveal (L9.3) fades the grid in
  animated: false,
});
