/**
 * L0.4 shooting-star, v3 (spec revision 3, D8; ticket 33): the signal packet. The direction frame does
 * not show it (an event 20 to 40 s apart is not in a still), so it is designed in the frame's
 * language [designed: 33]: a single lime voxel gliding along a line of the L0.1 ground grid, every
 * 20 to 40 s, on the high tier only and never under reduced motion. The registry name stays.
 *
 * [designed: 33] Where: the ground the rest camera sees clear of the platform is a far band behind
 * the disc (grid lines z = −1.6 k for k 13 to 16, rays of 38 to 46 world units); the packet glides
 * along x on one of those lines, across ten cells, fading in and out at the ends.
 * [designed: 33] Size: 0.12 world units, not D8's 0.04: at that distance 0.04 draws about 2 device px
 * at DPR 2 (under the AC-7 floor at DPR 1), and 0.12 draws it as large on screen as a tool voxel.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l0-shooting-star',
  code: 'L0.4',
  family: 'M06',
  colours: {
    /** D6 voxel.lit: the lime of the frame's lit voxels. */
    voxel: 'voxelLit',
  },
  params: {
    /** [designed: 33] The voxel's edge, world units (D8 names 0.04; see the header). */
    size: p(0.12, 0.04, 0.16),
    /** [designed: 33] Its alpha at full fade-in: a far event, under the near marks. */
    alpha: p(0.85, 0.6, 1),
    /** D8: seconds between the starts of two glides, at random in this range (20 to 40 s). */
    gapFromS: g(20),
    gapToS: g(40),
    /** [designed: 33] One glide's length, seconds, and how many grid cells it crosses. */
    glideS: p(6, 4, 9),
    cells: p(10, 6, 12),
    /** [designed: 33] The share of a glide spent fading in, and again fading out. */
    fadeShare: p(0.15, 0.05, 0.3),
    /** [designed: 33] The grid lines it may glide on: z = −cell × k for k in this range. */
    lineFrom: g(13),
    lineTo: g(16),
  },
  fixed: {
    bloom: false,
    highTierOnly: true,
    noneUnderReducedMotion: true,
  },
  notes: [
    '[designed: 33] The whole design: the frame has no packet (R6). One kit voxel (one instanced draw, the shaded faces), translucent, never on the bloom layer (D5 does not list it).',
    '[designed: 33] Low tier: none. Reduced motion: none. Light page theme: unchanged (D6 roles are the same in both themes).',
    'The forced state (the asset page) glides back to back, the first glide already under way, so a capture always shows one.',
  ],
});
