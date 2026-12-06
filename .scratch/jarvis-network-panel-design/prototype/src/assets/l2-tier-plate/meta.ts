/** L2.1 tier-plate, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createTierPlate } from './factory.ts';
import type { TierPlateProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<TierPlateProps>({
  id: 'l2-tier-plate',
  // v5 (spec revision 3, D9; ticket 34): the per-wedge pick and hover surface; a tier's light is its stack (L1.4) and bar (L2.3)
  version: 'v5',
  status: 'in review',
  approvedVersion: 'v3',
  factory: createTierPlate,
  props: { theme: 'dark', wedges: layout.wedges },
  states: [
    { name: 'idle', label: 'Idle: nothing drawn, still a pick target' },
    { name: 'hover', label: 'Hover: T3, nothing drawn here (its stack and bar light)', state: { hover: 'T3' } },
    { name: 'focused', label: 'Focused: T3, nothing drawn here (its stack and bar light)', state: { focus: 'T3' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
  ],
  // never rendered: the nine surfaces cost no draw call
  budget: { calls: 0 },
  animated: false,
});
