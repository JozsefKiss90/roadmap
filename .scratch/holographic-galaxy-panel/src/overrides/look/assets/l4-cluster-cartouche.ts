/**
 * Mock-up revision of L4.1 (l4-cluster-cartouche), the hero: the REZ crystal, with the copied factory
 * (overrides/assets/l4-cluster-cartouche/factory.ts), the grain sampler (src/crystal-grains.ts) and the
 * laser-edge moves (moves.ts LINE_MOVES crystals:*).
 *
 * The crystal joins the sphere (L3.4) and the pyramids (L3.5) as one symbol class. It takes on all of
 * their fundamental attributes:
 * - it is made of light grains on a fixed hull, added up (additive, no depth write); the obsidian glass
 *   passes are not drawn;
 * - the grains are brightest at grazing angles (Fresnel), so the body reads hollow;
 * - an edge cohort crowds the real hull edges, so the edges are made of light;
 * - faint interior grains fill the hollow;
 * - a seeded two-tone hue ramp, with a hot step on the brightest seeds where the light crowds;
 * - every grain shimmers at its own phase, and a band of brighter light travels up the crystal;
 * - the lit crystal is on the bloom layer.
 * The crystal keeps its own: the master shape and sizes, the thin laser edges, the glint, the pad and
 * every state. The grains' numbers are a new branch, `grains`, named in L3.5's vocabulary (`extend`
 * refuses a branch today's look has). Every other change is to a param today's look has (`revise`).
 */
import today from '@proto/look/assets/l4-cluster-cartouche.ts';
import { p } from '@proto/look/param.ts';
import { extend, revise } from '@holo/revise.ts';

const revised = revise(today, {
  // laser edges: thin, at full alpha and laser-bright, a narrow coloured bloom
  edge: {
    lit: { widthPx: p(1, 1, 1.5), alpha: p(1, 0.65, 1), haloAlpha: p(0.08, 0, 0.18), emission: p(1.2, 0.9, 1.6) },
    // at the panel's size a dozen edges share 15 px: the far side fainter, so the cage stays crisp
    back: p(0.12, 0, 1),
  },
  // the lit edges put all their light into the bloom, as the pyramids' grains do
  bloomShare: p(1, 0, 1),
  // the glint, a short laser pulse running up its edge
  glint: { length: p(0.2, 0.2, 0.5), widthPx: p(1.5, 1.25, 2.25) },
});

const grown = extend(revised, 'grains', {
  /** Grains per lit crystal by kind (L3.5: 4,800 facet, 640 interior on a hull ~20× the area); an unlit crystal has `unlitShare` of each. */
  count: { facet: p(700, 200, 1000), edge: p(420, 100, 600), inner: p(140, 40, 240) },
  unlitShare: p(0.5, 0.3, 0.7),
  /** σ of the grains' displacement along their normal, a share of the crystal's width (L3.5: .009 of its half-width). */
  jitter: p(0.02, 0.01, 0.04),
  /** L3.5 points: world size, and the floor and ceiling on screen, CSS px. */
  points: { sizeWorld: p(0.0055, 0.004, 0.0075), minPx: p(0.9, 0.75, 1.25), maxPx: p(3, 2, 4) },
  /** L3.5 face: base alpha, Fresnel, the edge cohort's lift, the lower facets' share, emission, shimmer and its rate (rad/s). */
  face: {
    alpha: p(0.1, 0.06, 0.2), fresnel: p(0.5, 0.1, 0.8), edge: p(0.5, 0.14, 0.8), lower: p(0.8, 0.7, 1),
    emission: p(1, 1, 2.2), shimmer: p(0.08, 0, 0.12), rate: p(1.2, 0.8, 1.6),
    /** The edge cohort's beat on the shared pulse, with the laser edges. */
    pulse: p(0.35, 0, 0.5),
  },
  /** L3.5 inner: the hollow's faint fill. */
  inner: { minAlpha: p(0.04, 0.02, 0.07), maxAlpha: p(0.1, 0.05, 0.14) },
  /** L3.5 band, up the crystal: alpha gain at its crest, speed in heights per second, period in heights, half-width a share of the period. */
  band: { gain: p(1.2, 0, 2), speed: p(0.18, 0.05, 0.4), period: p(1.6, 0.8, 2.5), width: p(0.16, 0.08, 0.32) },
  /** L3.5 hotThreshold: seeds above it step to the hot colour where the light crowds (edges, band). */
  hotThreshold: p(0.94, 0.8, 0.97),
  /** The holographic shift at the rim, cyan to magenta by seed: low. */
  chroma: p(0.35, 0, 0.5),
  /** An unlit crystal's grains: their light and alpha (its edges' luminance stays a third of the lit at most). */
  unlit: { emission: p(0.5, 0.3, 0.7), alpha: p(0.7, 0.5, 1) },
});

/**
 * Colour roles, all existing palette names (colours are named only in look files). The lit edge takes
 * dial.lit (#C455FF, the owner's ultraviolet-magenta) in place of crystal.edge's pale lavender. The
 * grains' ramp is deep to bright, as L3.5's amber to gold: lit, crystal.edgeUnlitVivid to dial.lit; unlit,
 * crystal.tintUnlit to crystal.edgeUnlitVivid. The hot step is crystal.edge's pale lavender, not white
 * (the owner's standing "no white dots"). The rim shift uses the L1.4 rim-glow roles, unused since the
 * rim stacks gave way to the tier pyramids.
 */
export default Object.freeze({
  ...grown,
  colours: Object.freeze({
    ...grown.colours,
    edge: 'dialLit',
    grainDeep: 'crystalEdgeUnlitVivid', grainBright: 'dialLit', grainHot: 'crystalEdge',
    grainDeepUnlit: 'crystalTintUnlit', grainBrightUnlit: 'crystalEdgeUnlitVivid',
    chromaCyan: 'rimGlowCyan', chromaMagenta: 'rimGlowMagenta',
  }),
});
