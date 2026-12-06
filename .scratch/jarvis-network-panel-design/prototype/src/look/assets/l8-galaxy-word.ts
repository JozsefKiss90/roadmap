/**
 * L8.6 galaxy-word: the display word's numbers (spec D11, D14 row L8.6), as data, written to CSS by
 * src/meta/theme.ts. The word keeps Unbounded (O6) and takes the dark roles in both page themes; its
 * glow drops to 0.6 of v1's. The caption beside it becomes an M07 readout.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l8-galaxy-word',
  code: 'L8.6',
  family: 'M07',
  colours: { word: 'metaHi', glow: 'hudGlow', glass: 'cyberGlass', rim: 'hudEdge', text: 'cyberText', value: 'cyberLavender' },
  params: {
    /** D14: text-shadow glow x 0.6: the tight shadow 80 % to 48 %, the wide one 55 % to 33 % (v1's dark-theme values). */
    glowTight: tuned(0.8, 0.48),
    glowWide: tuned(0.55, 0.33),
    glowRadiusPx: g(22),
    /** The word's size: clamp(min, 3.4vw, max), kept. */
    minPx: g(28),
    maxPx: g(46),
    captionPx: g(12),
    /** The caption's readout: the M07 glass and rim (the page's panel colour and 35 % at v1). */
    captionGlassAlpha: tuned(1, 0.88, 0.78, 0.92),
    captionRimAlpha: tuned(0.35, 0.5),
    /** D14: the crossfade, kept. */
    enterMs: g(360),
    leaveMs: g(260),
  },
  fixed: { face: 'Unbounded', captionFace: 'JetBrains Mono', radius: 'none' },
});
