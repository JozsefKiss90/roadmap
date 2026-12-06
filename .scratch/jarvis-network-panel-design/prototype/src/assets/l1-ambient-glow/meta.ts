/** L1.3 ambient-glow, as the registry and its asset prototype see it. v2: the floor as the M03 substrate (the cyberspace redesign, spec D10). */
import { defineAsset } from '../../asset-meta.ts';
import mock from '../../data/mock.json' with { type: 'json' };
import { galaxyLayout, type MockData } from '../../layout/index.ts';
import { createAmbientGlow } from './factory.ts';
import type { AmbientGlowProps } from './factory.ts';

const { wedges } = galaxyLayout(mock as unknown as MockData);

export const meta = defineAsset<AmbientGlowProps>({
  id: 'l1-ambient-glow',
  version: 'v2',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createAmbientGlow,
  // The preview adds eight lit stones so the light has something to show; the panel builds it without.
  // The wedges give the floor its boundary contours (spec D10), as the panel passes them.
  props: { theme: 'dark', specimen: true, wedges },
  states: [
    { name: 'dark', label: 'Dark theme', theme: 'dark' },
    { name: 'light', label: 'Light theme', theme: 'light' },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'low', position: [0, 1.6, 7.5], target: [0, 0, -1] },
    { name: 'behind', position: [2.5, 2.2, -8.5], target: [0, 0, 0] },
  ],
  // Lights cost none; the substrate floor is one call, the preview's specimen one more (the panel draws 1).
  budget: { calls: 2 },
  animated: true,
});
