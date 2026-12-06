/** L2.2 meander-border, as the registry and its asset prototype see it. v3: the wedge spokes as runs of flat cyan voxel tiles (spec revision 3, D9; ticket 34). */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createMeanderBorder } from './factory.ts';
import type { MeanderBorderProps } from './factory.ts';

const layout = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<MeanderBorderProps>({
  id: 'l2-meander-border',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createMeanderBorder,
  props: { theme: 'dark', wedges: layout.wedges },
  // [designed: 34] no state changes the spokes: at rest and with a tier in focus they are the same
  states: [
    { name: 'idle', label: 'Idle' },
    { name: 'focused', label: 'A tier in focus: unchanged', state: { focus: 'T3' } },
    { name: 'light', label: 'Light theme: the same D6 roles', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'close', position: [2.2, 1.6, 4.4], target: [1.4, 0, 1.6] },
  ],
  // one instanced draw call for every tile (spec revision 3, D16)
  budget: { calls: 1 },
  animated: false,
});
