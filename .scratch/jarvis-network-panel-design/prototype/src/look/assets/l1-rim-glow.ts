/**
 * L1.4 rim-glow (the arch): its numbers from the redesign (spec D6 row M03, D12, D14 row L1.4, owner
 * decision O4), as data. The carved body keeps its obsidian tokens, its profile and its height, with
 * half the sheen; its one line goes from steel to a single-hue cyberViolet contour.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l1-rim-glow',
  code: 'L1.4',
  family: 'M03',
  colours: {
    // the body: kept (D14: "body archBody kept")
    body: 'archBody',
    top: 'archTop',
    side: 'archSide',
    rim: 'archRim',
    rimLit: 'archRimLit',
    sheen: 'archSheen',
    /** O4 (taken provisionally, as the spec recommends): the edge line, archEdgeLine until v2, a single-hue violet contour. */
    line: 'cyberViolet',
    /** A hovered tier's arc: the gold tint of the crest channel and of the line, unchanged. */
    tint: 'tierGoldEdge',
  },
  params: {
    /**
     * The line's level: its colour times this, drawn additively at alpha 1, so the level is its emission.
     * D14: 0.45 today, 0.5 proposed in 0.35 to 0.6 (O4's wording keeps today's level; D14's row gives 0.5).
     * It is D14's 0.5, as the lead recorded for O4 (fix round 1; v3 first drew 0.6, the top of the range,
     * which read as a strong violet ring in the panel). D12 asks the contour for an index of 0.25 to 0.45:
     * 0.5 gives about 0.11 (0.18 at the glint's peak), and even 0.6 gives only 0.135. The gap is the owner's.
     */
    lineLevel: tuned(0.45, 0.5, 0.35, 0.6),
    /** D14: sheen x 0.5, on both sheen terms of the body (the studio streak and the hard specular). */
    sheen: tuned(1, 0.5),
    /** The streak's and the specular's strengths before that factor, as today. */
    streak: g(0.16),
    specular: g(1.4),
    /** D6, M03: the Fresnel rim term, on this body only. 0.3 today. */
    rimTerm: tuned(0.3, 0.25, 0, 0.4),
    /** The rim's Fresnel power, as today. */
    rimPower: g(4),
    /** The glint that travels round the line: one turn in this many seconds, adding this share of the level at its peak. Both as today. */
    glintPeriodS: g(60),
    glint: g(0.6),
    /** A hovered tier's arc: the line's gold is the tint times this, and its level rises by this share. As today. */
    tintLevel: g(1.25),
    tintBoost: g(0.6),
    /** The crest channel under a hover: the tint times this, mixed in by this. As today. */
    channelTint: g(0.75),
    channelMix: g(0.85),
    /** How fast the hover tint follows, per second. As today. */
    tintRate: g(9),
  },
  fixed: {
    bloom: 'the line only, as today; the body never',
    hueTravel: 'none: a brightness glint travels, the hue does not',
  },
  notes: [
    'The profile and the height (0.11) are untouched.',
    'The rim term keeps the body\'s own cool rim colours (archRim, archRimLit): D14 keeps the body.',
  ],
});
