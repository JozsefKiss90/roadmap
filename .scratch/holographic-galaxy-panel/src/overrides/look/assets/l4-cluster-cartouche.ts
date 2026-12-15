/**
 * Mock-up revision of L4.1 (l4-cluster-cartouche): the hero: glass and laser edges (with the copied factory and moves.ts CRYSTAL_GLASS, LINE_MOVES crystals:*).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l4-cluster-cartouche.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

const revised = revise(today, {
  // glass: the facet centres near clear, the Fresnel rim carries the colour
  back: { alpha: p(0.45, 0.4, 0.8) },
  front: { alpha: p(0.12, 0.1, 0.5), fresnelAlpha: p(0.6, 0.35, 0.6) },
  // laser edges: the lit edge at full alpha and emission, a narrow coloured bloom
  edge: { lit: { alpha: p(1, 0.65, 1), haloAlpha: p(0.2, 0, 0.2), emission: p(1.2, 0.9, 1.6) } },
  // the lit crystal joins the bloom with all its light
  bloomShare: p(0.85, 0, 1),
  // the glint, a short laser pulse running up its edge
  glint: { length: p(0.2, 0.2, 0.5), widthPx: p(1.5, 1.25, 2.25) },
});

/**
 * The glass's view-angle colour shift is drawn in two existing palette roles, unused since the rim
 * stacks (L1.4) gave way to the tier pyramids; colours are named only in look files.
 */
export default Object.freeze({ ...revised, colours: Object.freeze({ ...revised.colours, chromaCyan: 'rimGlowCyan', chromaMagenta: 'rimGlowMagenta' }) });
