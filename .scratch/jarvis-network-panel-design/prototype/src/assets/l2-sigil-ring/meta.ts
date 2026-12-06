/** L2.3 sigil-ring, as the registry and its asset prototype see it. v2: the bezel as lavender and violet instrument graduations (the cyberspace redesign, spec D10). */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, sigilRing, type MockData } from '../../layout/index.ts';
import { createSigilRing } from './factory.ts';
import type { SigilRingProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<SigilRingProps>({
  id: 'l2-sigil-ring',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createSigilRing,
  props: { theme: 'dark', sigils: sigilRing(layout), wedges: layout.wedges },
  states: [
    { name: 'idle', label: 'Idle' },
    { name: 'hover', label: 'Hover: T0 (N, Aries) ignites', state: { hover: 'T0' } },
    { name: 'focused', label: 'Focused: T4 (IV, Leo) ignites', state: { focus: 'T4' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    // close on T0's sigils (north), from outside the ring so its glyphs read upright
    { name: 'close', position: [0.35, 1.5, -6.4], target: [0.35, 0, -4.4] },
  ],
  budget: { calls: 2 },
  animated: false,
});
