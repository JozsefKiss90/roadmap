/**
 * L0.2 far-starfield: its numbers from the redesign (spec D14 "L0 Environment", D12 rank 7), as
 * data. The factory (src/assets/l0-far-starfield/factory.ts) draws with these.
 *
 * The naturalistic coloured sky becomes sparse cool pinpoints: no magenta stars, most stars
 * starWhite and a few cyberLavender, every star dimmer, the twinkle halved. The shells, the point
 * counts, the seeded positions and the point sizes are today's.
 *
 * D12 rank 7 asks the starfield for an index of 0.04 or less. Its brightest star (magnitude 1 in the
 * near shell) is drawn at alpha = shell brightness x gain = 1.3 x gain, so 0.04 needs a gain near
 * 0.09, and D14 holds the gain in 0.4 to 0.7. The gain stays in its range; the gap is reported.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';
import type { Param } from '../param.ts';

/** A value the builder chose where the spec names no number: no range, flagged `chosen: true` (a local marker until the look core has one). */
const chosen = (value: number): Param & { readonly chosen: true } => Object.freeze({ ...p(value), chosen: true as const });

export default defineAssetLook({
  id: 'l0-far-starfield',
  code: 'L0.2',
  family: 'M02',
  colours: {
    /** Most stars. */
    star: 'starWhite',
    /** The tinted few. */
    tint: 'cyberLavender',
  },
  params: {
    /** D14: the share of stars that take the tint (the rest are starWhite). Today 18% are cyan and 10% magenta. */
    tintShare: tuned(0.18, 0.15),
    /** D14: "magenta share 10% -> 0". */
    magentaShare: tuned(0.1, 0),
    /** D14: brightness gain x0.55 in 0.4 to 0.7, on every shell's own brightness. */
    gain: p(0.4, 0.4, 0.7),
    /** D14: twinkle amplitude x0.5. */
    twinkle: tuned(1, 0.5),
    /**
     * Today's twinkle depth: a star's alpha swings by twinkle x (base + byDimness x (1 - magnitude)),
     * so the dimmest stars swing most. Read by the shader and by the look report's twinkle peak.
     */
    twinkleDepth: { base: g(0.35), byDimness: g(0.3) },
    /** Today's alpha by magnitude, before the twinkle and the shell's brightness: base + byMag x magnitude. */
    magnitudeAlpha: { base: g(0.38), byMag: g(0.62) },
    /** The colour is drawn as it is: no emissive scale. */
    emission: g(1),
    /** Each shell's brightness before the gain, far to near: today's. */
    shellBrightness: { far: g(0.95), mid: g(1.1), near: g(1.3) },
    /** Each shell's point size in CSS px at magnitude 0, far to near: today's. */
    shellSizePx: { far: g(2.4), mid: g(3.0), near: g(3.8) },
    /** Each shell's point count, far to near: today's (the low tier draws the first shell alone). */
    shellCount: { far: g(3000), mid: g(1900), near: g(1100) },
    /**
     * Pinpoints, not glints: the shared sprite's alpha is masked to a round core in the shader, whole
     * inside `from` and gone beyond `to` (fractions of the sprite's radius), which takes off the
     * four-point spikes; the texture and the point size are unchanged, and the centre, where the peak
     * is read, is untouched. The builder's choice (D14 asks for "pinpoints"): chosen(), no range.
     */
    roundCore: { from: chosen(0.2), to: chosen(0.55) },
  },
  fixed: {
    /** The tint is per-point data drawn from the same seeded stream as today: one draw per star, so no position moves. */
    sameRandomStream: true,
  },
  notes: [
    'Additive, never on the bloom layer, as today.',
    'The light theme no longer dims the stars: the scene is painted in one theme (D11).',
  ],
});
