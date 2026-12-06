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
    /** D10, D14: the contour's alpha at rest and on the focused wedge's strips. */
    alphaRest: p(0.5, 0.35, 1.0),
    alphaLit: p(0.9, 0.35, 1.0),
    /** A dimmed wedge's strips: alpha times this, as today (1 - 0.35). */
    dimAlpha: g(0.65),
    /** A dimmed wedge's colour: times this, as today (1 - 0.55). */
    dimColour: g(0.45),
    /** How far a hovered wedge's strips go toward lit, as today. */
    hoverLight: g(0.35),
    /** The contour's emission: M03's edge emission (glow x 0.6 [0.4, 1.0]) at rest; lit, glow x 0.8, which is the colour itself (1.0), so the violet keeps its hue. */
    emissionRest: emit('glow', p(0.6, 0.4, 1.0)),
    emissionLit: emit('glow', p(0.8, 0.4, 1.0)),
    /** The contour is a hairline: a core of one CSS pixel, feathered over one more on each side. */
    widthPx: p(1.0, 0.75, 1.5),
    featherPx: p(1),
    /**
     * Where the key is too small on screen for a measured line (a stroke of the key is 10 texels wide),
     * the strip crossfades to the band about the half level of the key's filtered coverage: from this
     * many texels per framebuffer pixel to this many, at this gain. The band is the stroke's two edges
     * while they are apart, and the stroke's own hairline below that.
     */
    farFrom: p(1.0, 0.5, 3),
    farTo: p(2.0, 1, 6),
    farGain: p(0.3, 0.1, 1.0),
    /** The far outline: the edge of the filtered key, a hairline at this level of its coverage. Once the strokes have merged it is the key's two long rails. */
    farLevel: p(0.2, 0.1, 0.4),
    /** The mip bias of the far sample: smoother than the screen needs, so the band cannot sparkle. */
    farBias: p(0.5, 0, 2),
    /** How long a change of focus takes to settle, as today. */
    settleS: g(0.35),
  },
  fixed: {
    pattern: 'look.textures.meander, as today: no new texture',
    bloom: 'none',
  },
  notes: [
    'The engraved cut beside the key (a second, offset sample at alpha 0.25) is gone with the gold.',
    'From the panel\'s rest camera a strip is about 10 CSS px wide, so the key itself (7 units tall) is below a pixel per stroke: there the strip reads as a thin violet band with the key\'s two long rails, by the far band.',
  ],
});
