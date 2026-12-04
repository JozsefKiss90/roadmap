/** L1.1 disc-dust, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createDiscDust } from './factory.ts';
import type { DiscDustProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<DiscDustProps>({
  id: 'l1-disc-dust',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createDiscDust,
  props: { theme: 'dark', wedges, seed: 11 },
  // The spec's one state: focus dims it. The theme is shown in both.
  states: [
    { name: 'rest', label: 'At rest', theme: 'dark' },
    { name: 'focus', label: 'Focus dims it (T3 focused)', theme: 'dark', state: { focus: 'T3' } },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 11.5, 0.01], target: [0, 0, 0] },
    { name: 'low', position: [0, 1.6, 8.5], target: [0, 0, -0.5] },
  ],
  budget: { calls: 1 },
  animated: true,
});
