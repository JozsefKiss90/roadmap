/**
 * L6.1 implemented: the star in full neon (spec D12 rank 2, D14 rows L5.1 and L6.1). Its edge at
 * rest IS the luminance reference of the whole panel: toolGreenEdge at the neon level, alpha 1,
 * index 1.00 by definition (report.ts LUMINANCE_REF). The edge and its alpha are therefore grounded.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-implemented',
  code: 'L6.1',
  family: 'M05',
  colours: { core: 'toolGreenCore', hot: 'toolGreenHot', edge: 'toolGreenEdge' },
  params: {
    /** The edge: the neon level times the forms table's edge strength, 1. The reference: not tuned. */
    edge: emit('neon', g(1)),
    edgeAlpha: g(1),
    /**
     * The face's own alpha, mixed to the edge's by the edge line (D14 L5.1: 0.55 proposed, in 0.4 to 0.75; 0.42 here, for the darker glass the row asks for). New:
     * today the face is as opaque as the edge. The forms table's opacity (below) is the alpha of the
     * whole fragment and stays 1.
     */
    faceAlpha: tuned(1, 0.42, 0.4, 0.75),
    /** The glow core, kept (D14 L6.1): the glow level, shaded from `coreFloor` to 1 by the fixed light. */
    core: emit('glow', g(1)),
    coreFloor: g(0.55),
    /** The ignite flash, toolGreenHot at this share of the neon level at its height (the reveal and a new implemented status): kept. */
    igniteFlash: g(0.7),
    /** The share of toolGreenHot in the core colour: kept. */
    coreHot: g(0.5),
    /**
     * New: the face colour (the core above) is tinted toward the edge's toolGreenEdge by this share,
     * so the see-through face reads as dark green glass, not a near-white at partial alpha that shows
     * grey (D14 L5.1 "a darker face"). The edge, the reference, is untouched. Today 0 (no tint); the
     * range is the builder's.
     */
    faceTint: tuned(0, 0.7, 0.5, 0.7),
    /** The forms table's opacity, the alpha of the whole fragment: kept. Sizes and the split are geometry and stay in form.ts. */
    opacity: g(1),
  },
});
