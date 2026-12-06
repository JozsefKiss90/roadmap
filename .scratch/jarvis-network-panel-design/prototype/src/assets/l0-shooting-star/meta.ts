/** L0.4 shooting-star, as the registry and its asset prototype see it. v3 (ticket 33; spec revision 3, D8): the signal packet [designed: 33]. */
import { defineAsset } from '../../asset-meta.ts';
import { createShootingStar } from './factory.ts';
import type { ShootingStarProps } from './factory.ts';

export const meta = defineAsset<ShootingStarProps>({
  id: 'l0-shooting-star',
  version: 'v3',
  status: 'in review',
  approvedVersion: 'v1',
  factory: createShootingStar,
  // As the meta prototype draws it: one glide every 20 to 40 s.
  props: { theme: 'dark', seed: 4048, forced: false },
  // The spec gives it no states. The preview forces the packet (glides back to back) so the page
  // and its captures always show one; reduced motion and the low tier still turn it off.
  states: [
    { name: 'packet', label: 'Packet (forced)', theme: 'dark', props: { forced: true } },
    { name: 'packet-light', label: 'Packet (forced), light theme', theme: 'light', props: { forced: true } },
  ],
  views: [
    { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
    // close over the band of ground lines it glides on
    { name: 'ground', position: [0, -5.6, -16.5], target: [0, -9, -23] },
  ],
  budget: { calls: 1 },
  animated: true,
});
