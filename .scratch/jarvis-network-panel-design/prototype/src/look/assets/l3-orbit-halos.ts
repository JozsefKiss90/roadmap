/**
 * L3.2 orbit-halos: its numbers from the asset matrix (spec D14, "L3 Rings"), as data: the two
 * dotted orbits become faint lavender instrument dots, with half as many of them sparkling. The dot
 * counts, the radii and the creep are geometry and motion, which the redesign does not touch.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l3-orbit-halos',
  code: 'L3.2',
  family: 'M03',
  colours: {
    /** D14: orbitHalo (violet) goes to the structure's core line colour. */
    dot: 'cyberLavender',
  },
  params: {
    /** The dots' alpha: 0.6 today in the dark theme. */
    alpha: tuned(0.6, 0.4, 0.3, 0.5),
    /** The share of the dots that sparkle: 6 % today. D14 gives the new value no range. */
    sparkleShare: tuned(0.06, 0.03),
    /** A dot's size in CSS px: kept. */
    dotPx: g(2),
    /**
     * A sparkling dot's peak: its colour is multiplied by up to 1 + this. 1.6 today, which takes
     * cyberLavender past 1 in every channel, so a sparkling dot would clip to white; at 0.6 only blue
     * clips and the dot stays lavender. An amplitude, which may only come down from today's (D2); the
     * spec names no value and no range for it, so none is invented here: 0.6 is for the lead to confirm.
     */
    sparkleGlow: tuned(1.6, 0.6),
    /** A sparkling dot's alpha is multiplied by up to this: kept. */
    sparkleAlphaCap: g(1.6),
    /** A sparkling dot grows by up to this share at its peak: kept. */
    sparkleSize: g(0.6),
  },
  fixed: {
    depthTest: true,
    depthWrite: false,
    bloom: false,
  },
  notes: [
    'The colour is drawn as it is (emission 1): D14 names a colour and an alpha for the dots and no emission, and they never bloom.',
    'The sparkle is an existing loop: its period, phase and trigger are unchanged; only how many dots take part changes (D14).',
    'The scene is painted in the dark theme whatever the page\'s (D11), so the light theme\'s old alpha (0.55) is no longer drawn.',
  ],
});
