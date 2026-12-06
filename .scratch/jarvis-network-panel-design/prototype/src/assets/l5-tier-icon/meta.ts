/** L5.4 tier-icon, as the registry and its asset prototype see it: one tier wedge of the mock data as a standalone icon. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, sigilRing, type MockData } from '../../layout/index.ts';
import { ICON_VIEWS } from '../l5-cluster-icon/meta.ts';
import { createTierIcon } from './factory.ts';
import type { TierIconProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);
/** T3 as on L2.1's page: its wedge and its sigil (III, and its sign). */
export const ICON_TIER = { wedge: layout.wedges.find((w) => w.id === 'T3')!, sigil: sigilRing(layout).find((s) => s.tier === 'T3')! };

export const meta = defineAsset<TierIconProps>({
  id: 'l5-tier-icon',
  // v4 (the cyberspace redesign): inherits L2.1 v4 and L2.3 v2; the glyph's side from 0.5 to 0.6 (owner decision O7, taken provisionally)
  version: 'v4',
  status: 'in review',
  approvedVersion: 'v3',
  factory: createTierIcon,
  props: { theme: 'dark', ...ICON_TIER },
  states: [
    { name: 'idle', label: 'Idle: the plate shows its active gold look, so the icon never vanishes' },
    { name: 'hover', label: 'Hover: light sweeps, the sigil ignites', state: { hover: ICON_TIER.wedge.id } },
    { name: 'focused', label: 'Focused: the edges glow, the sigil lit', state: { focus: ICON_TIER.wedge.id } },
    { name: 'dimmed', label: 'Dimmed: another legend entry isolated', state: { isolate: 'tool' } },
  ],
  views: ICON_VIEWS,
  budget: { calls: 2 },
  animated: true,
});
