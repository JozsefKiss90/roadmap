/** L0.4 shooting-star, as the registry and its asset prototype see it. */
import { defineAsset } from '../../asset-meta.ts';
import { createShootingStar } from './factory.ts';
import type { ShootingStarProps } from './factory.ts';

export const meta = defineAsset<ShootingStarProps>({
  id: 'l0-shooting-star',
  version: 'v1',
  status: 'in review',
  approvedVersion: null,
  factory: createShootingStar,
  // As the meta prototype draws it: one streak every 20 to 40 s.
  props: { theme: 'dark', seed: 4048, distance: 64, forced: false },
  // The spec gives it no states. The preview forces the streak (flights back to back) so the page
  // and its captures always show one; reduced motion still turns it off.
  states: [
    { name: 'streak', label: 'Streak (forced)', theme: 'dark', props: { forced: true } },
    { name: 'streak-light', label: 'Streak (forced), light theme', theme: 'light', props: { forced: true } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    { name: 'sky', position: [0, 0.4, 0], target: [0, -5.5, -10] },
  ],
  budget: { calls: 1 },
  animated: true,
});
