/** L2.3 sigil-ring, as the registry and its asset prototype see it. v3: the block dial, one lit-share bar per tier (spec revision 3, D9, ruling R1; ticket 34). v4 (ticket 40): asks for frames while the tier light settles. v5: the owner's recolour (2026-12-07), violet-magenta lit blocks that glow. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, sigilRing, type MockData } from '../../layout/index.ts';
import { createSigilRing } from './factory.ts';
import type { SigilRingProps } from './factory.ts';

const data = mock as unknown as MockData & { tools: { id: string; tier: string }[]; mock: { status: Record<string, string> } };
const layout = galaxyLayout(data);
/** Every tool and its tier, and the mock data's implemented tools: what the bars and the stacks count. */
export const TIER_DATA = {
  tools: data.tools.map(({ id, tier }) => ({ id, tier })),
  implemented: data.tools.filter((t) => data.mock.status[t.id] === 'implemented').map((t) => t.id),
};

export const meta = defineAsset<SigilRingProps>({
  id: 'l2-sigil-ring',
  // v5 (the owner's recolour, 2026-12-07): dial.lit on the bloom layer, dial.off, dial.edge, dial.lift
  version: 'v5',
  status: 'in review',
  approvedVersion: 'v4',
  factory: createSigilRing,
  props: { theme: 'dark', sigils: sigilRing(layout), wedges: layout.wedges, ...TIER_DATA },
  states: [
    { name: 'idle', label: 'Idle: each bar lit by its tier\'s implemented share (R1)' },
    { name: 'hover', label: 'Hover: T3\'s bar lights [designed: 34]', state: { hover: 'T3' } },
    { name: 'focused', label: 'Focused: T5\'s bar lights fully [designed: 34]', state: { focus: 'T5' } },
    { name: 'light', label: 'Light theme: the same D6 roles', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'close', position: [0.35, 1.5, -6.4], target: [0.35, 0, -4.4] },
  ],
  // the blocks (one instanced call) and the outline line (cores and halo); the pick quads are never rendered
  budget: { calls: 3 },
  animated: false,
});
