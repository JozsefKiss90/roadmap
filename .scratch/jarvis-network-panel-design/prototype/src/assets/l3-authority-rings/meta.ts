/** L3.1 authority-rings, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createAuthorityRings } from './factory.ts';
import type { AuthorityRingsProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<AuthorityRingsProps>({
  id: 'l3-authority-rings',
  // v3 (spec revision 3, D9; ticket 34): bands of flat violet voxel tiles, ported from the direction frame
  // v4 (the owner's request, 2026-12-07): the kit's glass finish and a slight glow; approved with layout v3
  version: 'v4',
  status: 'approved', // v4 approved by the owner, 2026-12-07 (layout v3)
  approvedVersion: 'v4',
  factory: createAuthorityRings,
  props: { theme: 'dark', wedges },
  // [designed: 34] no state changes the bands: at rest, with a tier or a tool in focus, they are the same
  states: [
    { name: 'rest', label: 'At rest' },
    { name: 'focus-tier', label: 'A tier in focus: unchanged', state: { focus: 'T3' } },
    { name: 'light', label: 'Light theme: the same D6 roles', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
    { name: 'close', position: [1.2, 1.3, 4.6], target: [0.6, 0, 2.6] },
  ],
  // one instanced draw call for every tile (spec revision 3, D16)
  budget: { calls: 1 },
  animated: false,
});
