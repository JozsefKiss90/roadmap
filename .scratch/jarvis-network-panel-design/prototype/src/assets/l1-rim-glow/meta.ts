/** L1.4 rim-glow v5, re-roled as the rim tier stacks (spec revision 3, D2, D9, ruling R2; ticket 34; v5, ticket 40: asks for frames while the tier light settles), as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { TIER_DATA } from '../l2-sigil-ring/meta.ts';
import { createRimGlow } from './factory.ts';
import type { RimGlowProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<RimGlowProps>({
  id: 'l1-rim-glow',
  version: 'v5',
  status: 'in review',
  approvedVersion: 'v2',
  factory: createRimGlow,
  props: { theme: 'dark', wedges, ...TIER_DATA },
  states: [
    { name: 'rest', label: 'At rest: one cube per implemented tool, by tier', theme: 'dark' },
    { name: 'hover-t3', label: 'Tier T3 hovered: its stack lights [designed: 34]', theme: 'dark', state: { hover: 'T3' } },
    { name: 'focus-t6', label: 'Tier T6 focused: its stack lights fully [designed: 34]', theme: 'dark', state: { focus: 'T6' } },
    { name: 'light', label: 'Light theme: the same D6 roles', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 12.5, 0.01], target: [0, 0, 0] },
    { name: 'edge', position: [3.2, 1.3, -7.6], target: [0, 0, -4.4] },
  ],
  // the cubes (one instanced call) and their outline line (cores and halo)
  budget: { calls: 3 },
  animated: false,
});
