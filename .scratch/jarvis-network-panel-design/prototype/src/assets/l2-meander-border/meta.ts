/** L2.2 meander-border, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createMeanderBorder } from './factory.ts';
import type { MeanderBorderProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<MeanderBorderProps>({
  id: 'l2-meander-border',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createMeanderBorder,
  props: { theme: 'dark', wedges: layout.wedges },
  // The spec's state: focus brightens the focused wedge's edges (the others recede).
  states: [
    { name: 'idle', label: 'Idle' },
    { name: 'focused', label: 'Focused: T3 edges brighten', state: { focus: 'T3' } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'close', position: [2.2, 1.6, 4.4], target: [1.4, 0, 1.6] },
  ],
  budget: { calls: 1 },
  animated: false,
});
