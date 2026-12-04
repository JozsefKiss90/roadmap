/** L1.4 rim-glow, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createRimGlow } from './factory.ts';
import type { RimGlowProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<RimGlowProps>({
  id: 'l1-rim-glow',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createRimGlow,
  props: { theme: 'dark', wedges },
  states: [
    { name: 'rest', label: 'At rest', theme: 'dark' },
    { name: 'hover-t3', label: 'Tier T3 hovered: its arc tinted', theme: 'dark', state: { hover: 'T3' } },
    { name: 'hover-t0', label: 'Tier T0 hovered: its arc tinted', theme: 'dark', state: { hover: 'T0' } },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 12.5, 0.01], target: [0, 0, 0] },
    { name: 'edge', position: [3.2, 1.3, -7.6], target: [0, 0, -4.4] },
  ],
  budget: { calls: 1 },
  animated: true,
});
