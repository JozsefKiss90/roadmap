/** L2.1 tier-plate, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createTierPlate } from './factory.ts';
import type { TierPlateProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<TierPlateProps>({
  id: 'l2-tier-plate',
  // v4 (the cyberspace redesign, spec D10, owner decision O3 taken provisionally): the lit wash is removed
  version: 'v4',
  status: 'in review',
  approvedVersion: 'v3',
  factory: createTierPlate,
  props: { theme: 'dark', wedges: layout.wedges },
  states: [
    { name: 'idle', label: 'Idle: nothing drawn, still a pick target' },
    { name: 'hover', label: 'Hover: T3 shows its gold outline, no wash', state: { hover: 'T3' } },
    { name: 'focused', label: 'Focused: T3, brighter gold', state: { focus: 'T3' } },
    { name: 'dimmed', label: 'Dimmed: T6 focused, the rest stay invisible', state: { focus: 'T6' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'close', position: [3.2, 2.4, 5.6], target: [1.6, 0, 1.6] },
    { name: 'side', position: [0, 1.2, 16.6], target: [0, 0, 0] },
  ],
  budget: { calls: 9 },
  animated: true,
});
