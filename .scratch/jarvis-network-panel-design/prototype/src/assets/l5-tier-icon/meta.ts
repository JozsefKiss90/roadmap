/** L5.4 tier-icon, as the registry and its asset prototype see it: a tier as the legend's icon, a lit dial block beside a stack cube (spec revision 3, D9; ticket 34). */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, sigilRing, type MockData } from '../../layout/index.ts';
import { ICON_VIEWS } from '../l5-cluster-icon/meta.ts';
import { createTierIcon } from './factory.ts';
import type { TierIconProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);
/** T3, the tier the icon answers to (the legend draws it focused: lit). */
export const ICON_TIER = { wedge: layout.wedges.find((w) => w.id === 'T3')!, sigil: sigilRing(layout).find((s) => s.tier === 'T3')! };

export const meta = defineAsset<TierIconProps>({
  id: 'l5-tier-icon',
  // v5 (spec revision 3, D9; ticket 34): a lit dial block beside a stack cube [designed: 34]
  // v6 (the owner's recolour, 2026-12-07): the dial block in dial.lit with its dial.edge outline, as L2.3 v5
  version: 'v6',
  status: 'in review',
  approvedVersion: 'v5',
  factory: createTierIcon,
  props: { theme: 'dark', ...ICON_TIER },
  states: [
    { name: 'idle', label: 'Idle: a lit dial block beside a stack cube, as a tier at rest' },
    { name: 'hover', label: 'Hover: both brighten', state: { hover: ICON_TIER.wedge.id } },
    { name: 'focused', label: 'Focused: both brighten (the legend draws it so)', state: { focus: ICON_TIER.wedge.id } },
    { name: 'dimmed', label: 'Dimmed: another legend entry isolated; fades, never vanishes', state: { isolate: 'tool' } },
  ],
  views: ICON_VIEWS,
  // the two voxels (one instanced call) and the two outline colours (one line each; their halos are never drawn)
  budget: { calls: 3 },
  animated: false,
});
