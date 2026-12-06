/**
 * L3.4 galaxy-centre, as the registry and its asset prototype see it. v2 (ticket 33; spec revision 3,
 * D8 and ruling R3): the voxel step pyramid of the direction frame, beside the kept mount point.
 */
import { defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createGalaxyCentre } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-galaxy-centre',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createGalaxyCentre,
  props: { theme: 'dark' },
  // No states; the scene is painted the same in both themes (D6).
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'close', position: [0, 1.6, 2.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 3.2, 0.01], target: [0, 0, 0] },
  ],
  // one instanced voxel set, and the outline ink's core and halo
  budget: { calls: 3 },
  animated: false,
});
