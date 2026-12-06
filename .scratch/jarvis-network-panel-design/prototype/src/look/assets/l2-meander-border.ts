/**
 * L2.2 meander-border: its numbers from the redesign (spec D10, D14 row L2.2), as data. The strips
 * keep their geometry, their UVs and the Greek-key texture as the pattern source; the key is redrawn
 * as a cyberViolet contour: alpha on the key's edges, found in the shader, not on its fills.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-meander-border',
  code: 'L2.2',
  family: 'M03',
  colours: {
    contour: 'cyberViolet',
  },
  params: {
    /**
     * D10, D14: the contour's alpha at rest and on the focused wedge's strips, in [0.35, 1.0]. D10
     * proposes 0.5 at rest; the panel review found the strips louder than the r 160 ring there, so rest
     * sits toward the bottom of the range. Lit stays D10's 0.9.
     */
    alphaRest: p(0.35, 0.35, 1.0),
    alphaLit: p(0.9, 0.35, 1.0),
    /** A dimmed wedge's strips: alpha times this, as today (1 - 0.35). */
    dimAlpha: g(0.65),
    /** A dimmed wedge's colour: times this, as today (1 - 0.55). */
    dimColour: g(0.45),
    /** How far a hovered wedge's strips go toward lit, as today. */
    hoverLight: g(0.35),
    /**
     * The contour's emission: M03's edge emission (glow x [0.4, 1.0]; D6 proposes 0.6). Rest sits near
     * the bottom, so the spokes stay under the r 160 ring; lit lower than the colour itself, so the
     * focused wedge's gold outline stays the brightest line on its edge.
     */
    emissionRest: emit('glow', p(0.45, 0.4, 1.0)),
    emissionLit: emit('glow', p(0.5, 0.4, 1.0)),
    /** The contour and the rails are hairlines: a core of one CSS pixel. */
    widthPx: p(1.0, 0.75, 1.5),
    /** Feathered over half a CSS pixel beyond each side of the core. */
    featherPx: p(0.5, 0.25, 1),
    /** The contour is never wider than this share of one stroke of the key on screen. */
    contourCap: p(0.33, 0.2, 0.5),
    /**
     * Above keyFadeTo framebuffer pixels per stroke the key is drawn as its contour; from keyFadeFrom
     * down it gives way to the key's strokes themselves (see strokeFadeFrom).
     */
    keyFadeFrom: p(2, 2, 4),
    keyFadeTo: p(3, 3, 6),
    /**
     * Fix round 2 (review): between these many framebuffer pixels per stroke and keyFadeFrom, a stroke is
     * one to three pixels wide, its contour has collapsed onto it, and the key's own strokes are drawn as
     * the hairline; below strokeFadeFrom only the two long strokes stay, as rails.
     */
    strokeFadeFrom: p(1, 1, 2),
    strokeFadeTo: p(1.5, 1.5, 2.5),
    /** The strokes also need the key not foreshortened too hard: along the worse screen axis, this share of the thresholds above. */
    strokeWorseAxis: p(0.6, 0.4, 1),
    /** How long a change of focus takes to settle, as today. */
    settleS: g(0.35),
  },
  fixed: {
    pattern: 'look.textures.meander, as today: no new texture',
    bloom: 'none',
    band: 'none: no band and no fill in any state',
  },
  notes: [
    'The engraved cut beside the key (a second, offset sample at alpha 0.25) is gone with the gold.',
    'From the panel\'s rest camera a strip is about 10 CSS px wide, so one stroke of the key is about 1.4 CSS px: at DPR 1 the inner key fades out and the strip is the key\'s two long strokes as two hairlines; at DPR 2 (about 2.8 framebuffer px per stroke) the key\'s strokes themselves are the hairline, so the key reads.',
    'A lit wedge\'s strip leaves clear the band under the plate\'s gold outline (its width from l2-tier-plate.ts), so the plates keep render order 0 as today (M03) and the gold is not covered.',
    'Ranges proposed by the implementer, not by the spec: widthPx [0.75, 1.5] (borrowed from M02\'s line width), featherPx, contourCap, keyFadeFrom, keyFadeTo, strokeFadeFrom, strokeFadeTo and strokeWorseAxis. The spec sets only the alphas, the dim factor and (through M03) the emission range.',
  ],
});
