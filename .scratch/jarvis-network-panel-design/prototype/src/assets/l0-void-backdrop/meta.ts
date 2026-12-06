/** L0.1 void-backdrop, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createVoidBackdrop } from './factory.ts';
import type { VoidBackdropProps } from './factory.ts';

export const meta = defineAsset<VoidBackdropProps>({
  id: 'l0-void-backdrop',
  version: 'v2',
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
    // v2, for the wireframe: the panel's camera at its shallowest polar angle (1.2 rad), and the
    // panel's camera turned to face the point the meridians converge on (azimuth 200 degrees)
    { name: 'shallow', position: [0, 6.02, 15.47], target: [0, 0, 0], fov: 30 },
    { name: 'converge', position: [4.45, 10.32, -12.22], target: [0, 0, 0], fov: 30 },
  ],
  budget: { calls: 1 },
  animated: true,
});
