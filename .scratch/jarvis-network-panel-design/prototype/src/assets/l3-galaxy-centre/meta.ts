/**
 * L3.4 galaxy-centre, as the registry and its asset prototype see it. It draws nothing (budget 0);
 * the asset prototype page shows its mount point and reserved radius with a page-only DOM helper.
 */
import { defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createGalaxyCentre } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-galaxy-centre',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createGalaxyCentre,
  props: { theme: 'dark' },
  states: [{ name: 'empty', label: 'Empty mount point' }],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'close', position: [0, 1.6, 2.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 3.2, 0.01], target: [0, 0, 0] },
  ],
  budget: { calls: 0 },
  animated: false,
});
