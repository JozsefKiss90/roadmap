/**
 * L3.4 galaxy-centre, as the registry and its asset prototype see it. v3 (the owner's request of
 * 2026-12-07, brief rez-luminous-sphere-r3f-spec.md): the luminous particle sphere, in review; the
 * owner's approval stays at v2 (the voxel step pyramid) until the owner approves v3.
 */
import { defineAsset } from '../../asset-meta.ts';
import { createGalaxyCentre, type GalaxyCentreProps } from './factory.ts';

export const meta = defineAsset<GalaxyCentreProps>({
  id: 'l3-galaxy-centre',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v2',
  factory: createGalaxyCentre,
  props: { theme: 'dark' },
  // The scene is painted the same in both themes (D11); the brief's pulse and its two switches.
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
    { name: 'pulse', label: 'Pulse (the brief\'s beat or hover driver at 1)', theme: 'dark', props: { pulse: 1 } },
    { name: 'bare', label: 'No reticle, no blocks', theme: 'dark', props: { showReticle: false, showBlocks: false } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'centre', position: [0, 2.3, 2.9], target: [0, 0.24, 0] },
    { name: 'close', position: [0, 0.75, 1.55], target: [0, 0.24, 0] },
  ],
  // high tier: one points object (shell, halo, inner specks), the instanced blocks, the reticle's ink (core and
  // halo); the low tier hides the ink's halo (3)
  budget: { calls: 4 },
  animated: true,
});
