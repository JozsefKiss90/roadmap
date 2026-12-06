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
      /** D10, D14: the ticks' alpha, minor (every 2 degrees) and major (every 10) alike. */
      tickAlpha: p(0.5, 0.35, 0.7),
      /** The ticks are hairlines: a core of one CSS pixel. */
      tickWidthPx: p(1),
      /** D10: the two rims are 1 px cyberViolet contours; their alpha is M03's edge alpha. */
      rimAlpha: p(0.55, 0.35, 0.8),
      rimWidthPx: p(1),
      /** The third, inner hairline: lavender like the ticks, at 0.6 of their alpha, the share it has of the rims today. */
      hairlineShare: g(0.6),
      /** Every line feathers over one CSS pixel beyond its core. */
      featherPx: p(1),
      /** The lines' emission: M03's edge emission (glow x [0.4, 1.0]); 0.8 is the colour itself. */
      lineEmission: emit('glow', p(0.8, 0.4, 1.0)),
      /** The fill over the whole bezel: ivory at 0.07 today, cyberSurface inside the no-colour-surface cap (M03 face alpha, at most 0.06). */
      fillAlpha: tuned(0.07, 0.05, 0, 0.06),
      /**
       * A hovered or focused tier's arc keeps its sigilNeon light (tier identity). Until v2 it was a tinted
       * face (neon x 0.16 at alpha 0.13) with the tint added to the lines; a tinted face is a colour
       * surface, so the light is now carried by the arc's lines alone: its rims and ticks go this far
       * toward sigilNeon at this level, and its face stays the surface.
       */
      litLineMix: p(0.85, 0.5, 1),
      litLineLevel: p(1, 0.8, 1.25),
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
  ],
});
