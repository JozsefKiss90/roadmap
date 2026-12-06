/** L1.4 rim-glow v2 (a carved obsidian arch, changed by the owner, 2026-12-04, ticket 19), as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createRimGlow } from './factory.ts';
import type { RimGlowProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<RimGlowProps>({
  id: 'l1-rim-glow',
  // v3 (the cyberspace redesign, spec D14, owner decision O4 taken provisionally): half the sheen, a cyberViolet contour line
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v2',
  factory: createRimGlow,
  props: { theme: 'dark', wedges },
  states: [
    { name: 'rest', label: 'At rest', theme: 'dark' },
    { name: 'hover-t3', label: 'Tier T3 hovered: gold fills its arc of the crest channel and edge line', theme: 'dark', state: { hover: 'T3' } },
    { name: 'hover-t0', label: 'Tier T0 hovered: its arc tinted gold', theme: 'dark', state: { hover: 'T0' } },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'top', position: [0, 12.5, 0.01], target: [0, 0, 0] },
    { name: 'edge', position: [3.2, 1.3, -7.6], target: [0, 0, -4.4] },
    { name: 'profile', position: [1.1, 0.32, -6.2], target: [0, 0.03, -5.16], fov: 30 },
  ],
  budget: { calls: 2 },
  animated: true,
});
