import { DEFAULT_VIEWS, defineAsset } from '../../asset-meta.ts';
import type { AssetProps } from '../../contract.ts';
import { createRezBipyramid } from './factory.ts';

export const meta = defineAsset<AssetProps>({
  id: 'l3-rez-bipyramid',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createRezBipyramid,
  props: { theme: 'dark' },
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'three-quarter', position: [0.77, 0.19, 2.03], target: [0, 0.20, 0] },
    { name: 'side', position: [0, 0.28, 2.15], target: [0, 0.20, 0] },
    DEFAULT_VIEWS[0]!,
  ],
  budget: { calls: 1 },
  animated: true,
});
