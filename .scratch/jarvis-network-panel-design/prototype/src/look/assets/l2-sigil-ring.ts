/**
 * L2.3 sigil-ring: its numbers from the redesign (spec D5, D10, D12, D14 row L2.3), as data. The bezel
 * goes from engraved ivory and gold to instrument graduations (M03): lavender hairline ticks and two
 * violet rim contours. The glyphs are tier identity (M05): numerals ivory, signs gold, as today, both
 * igniting to sigilNeon.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l2-sigil-ring',
  code: 'L2.3',
  family: 'M03',
  alsoFamily: 'M05',
  colours: {
    // the bezel (M03)
    surface: 'cyberSurface',
    rim: 'cyberViolet',
    tick: 'cyberLavender',
    // the glyphs, and the lit arc's light (M05, tier identity: D5 and D14)
    numeral: 'bezelIvory',
    sign: 'bezelGold',
    ignited: 'sigilNeon',
  },
  params: {
    bezel: {
      /**
       * D10, D14: the ticks' alpha, in [0.35, 0.7] (D10 proposes 0.5). Fix round 1: a major tick (every
       * 10 degrees) sits above a minor one (every 2), inside the same range, so the two read apart.
       */
      tickAlphaMinor: p(0.4, 0.35, 0.7),
      tickAlphaMajor: p(0.65, 0.35, 0.7),
      /** The ticks' spacing in degrees, as today (D14 Accept: "tick spacing unchanged"): minor every 2, major every 10. */
      tickMinorDeg: g(2),
      tickMajorDeg: g(10),
      /** The ticks are hairlines: a core of one CSS pixel. */
      tickWidthPx: p(1),
      /** D10: the two rims are 1 px cyberViolet contours; their alpha is M03's edge alpha [0.35, 0.8], here 0.45 so the ring family sits under the r 160 ring. */
      rimAlpha: p(0.45, 0.35, 0.8),
      rimWidthPx: p(1),
      /** The third, inner hairline: lavender like the ticks, at the bottom of the ticks' range, so the violet rim beside it reads as one contour. */
      hairlineAlpha: p(0.35, 0.35, 0.7),
      /** Every line feathers over half a CSS pixel beyond its core. */
      featherPx: p(0.5, 0.25, 1),
      /** The lines' emission: M03's edge emission (glow x [0.4, 1.0]); 0.8 is the colour itself. */
      lineEmission: emit('glow', p(0.8, 0.4, 1.0)),
      /** The fill over the whole bezel: ivory at 0.07 today, cyberSurface inside the no-colour-surface cap (M03 face alpha, at most 0.06). */
      fillAlpha: tuned(0.07, 0.05, 0, 0.06),
      /**
       * A hovered or focused tier's arc keeps its sigilNeon light (tier identity). Until v2 it was a tinted
       * face (neon x 0.16 at alpha 0.13) with the tint added to the lines; a tinted face is a colour
       * surface, so the light is now carried by the arc's lines alone. Fix round 1: inside the lit arc the
       * line colour IS sigilNeon (replaced, not mixed over the violet and lavender, which made a dull tan),
       * at each line's own alpha and width, at this glow-level emission (glow x 0.8 is the colour itself).
       */
      litLineEmission: emit('glow', p(0.8, 0.4, 1.0)),
    },
    glyph: {
      /** The glyphs at rest: the colour times this, as today. */
      restLevel: g(0.95),
      /**
       * An ignited glyph: sigilNeon at the neon level, scaled so that its D12 index (rank 3, "Tier glyph,
       * ignited": 0.75 in 0.6 to 0.9) is 0.745. At the look's neon (x 1, today) it is 0.93. The range is
       * the one that keeps the index inside D12's.
       */
      ignited: emit('neon', p(0.8, 0.65, 0.96)),
      /** The ignite's duration in seconds, as today. */
      igniteS: g(0.25),
    },
  },
  fixed: {
    ticks: 'minor every 2 degrees, major every 10, as today',
    bloom: 'the glyph mesh, partial: only an ignited glyph draws into the bloom source; the bezel never',
  },
  notes: [
    'No engraved gold remains on the bezel: its rims are cyberViolet, its ticks and inner hairline cyberLavender, its fill cyberSurface.',
    'D5 reads "numeral ivory to gold"; D14 keeps the glyphs "ivory/gold to neon". D14 wins (lead decision, provisional): numerals stay ivory, signs stay gold.',
    'v1 set userData.bloomSource on the glyph mesh and then replaced userData, so the bloom source drew every glyph; v2 keeps the hook.',
    'Ranges proposed by the implementer, not by the spec: glyph.ignited [0.65, 0.96] x neon (M05 says "per status"; the range is the one that keeps the D12 index of the ignited glyph inside 0.6 to 0.9), featherPx, and litLineEmission (M03\'s edge emission range, borrowed). hairlineAlpha borrows the ticks\' D14 range.',
  ],
});
