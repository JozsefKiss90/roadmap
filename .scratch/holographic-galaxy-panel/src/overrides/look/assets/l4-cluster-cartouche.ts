/**
 * Mock-up revision of L4.1 (l4-cluster-cartouche), the hero: the REZ crystal, with the copied factory
 * (overrides/assets/l4-cluster-cartouche/factory.ts), the grain sampler (src/crystal-grains.ts) and the
 * floor grains (the pads and the focus ring). The asset draws no line.
 *
 * The crystal joins the sphere (L3.4) and the pyramids (L3.5) as one symbol class. It takes on all of
 * their fundamental attributes:
 * - it is made of light grains on a fixed hull, added up (additive, no depth write); the obsidian glass
 *   passes are not drawn;
 * - the grains are brightest at grazing angles (Fresnel), so the body reads hollow;
 * - its edges are made of light and nothing else: a dense, tight edge cohort on the real hull edges, no
 *   line drawn (today's edge lines and glint line are gone; the glint is light running up the cohort);
 * - faint interior grains fill the hollow;
 * - a seeded two-tone hue ramp, with a hot step on the brightest seeds where the light crowds;
 * - every grain shimmers at its own phase, and a band of brighter light travels up the crystal;
 * - the lit crystal is on the bloom layer.
 * The crystal keeps its own: the master shape and sizes, the glint's timing, the projector pad's and the
 * focus ring's radii, alphas and timing (both now rings of floor grains, `grains.floor`) and every state. The grains' numbers are a new branch, `grains`, named in L3.5's vocabulary (`extend`
 * refuses a branch today's look has). Every other change is to a param today's look has (`revise`).
 */
import today from '@proto/look/assets/l4-cluster-cartouche.ts';
import { p } from '@proto/look/param.ts';
import { extend, revise } from '@holo/revise.ts';

const revised = revise(today, {
  // the edge cohort on the crystal's far side: fainter, so the cage of light stays crisp
  edge: { back: p(0.3, 0, 1) },
  // the glint, a short run of light up its edge's cohort
  glint: { length: p(0.2, 0.2, 0.5) },
});

const grown = extend(revised, 'grains', {
  /** Grains per lit crystal by kind (L3.5: 4,800 facet, 640 interior on a hull ~20× the area); an unlit crystal has `unlitShare` of each. */
  count: { facet: p(700, 200, 1000), edge: p(1200, 400, 1800), inner: p(140, 40, 240) },
  unlitShare: p(0.5, 0.3, 0.7),
  /** σ of the grains' displacement along their normal, a share of the crystal's width (L3.5: .009 of its half-width). */
  jitter: p(0.02, 0.01, 0.04),
  /** σ of the edge cohort's displacement, a share of the crystal's width: tight, so the cohort draws a sharp edge. */
  jitterEdge: p(0.004, 0.002, 0.01),
  /** L3.5 points: world size, and the floor and ceiling on screen, CSS px. */
  points: { sizeWorld: p(0.0055, 0.004, 0.0075), minPx: p(0.9, 0.75, 1.25), maxPx: p(3, 2, 4) },
  /** L3.5 face: base alpha, Fresnel, the edge cohort's lift, the lower facets' share, emission, shimmer and its rate (rad/s). */
  face: {
    alpha: p(0.1, 0.06, 0.2), fresnel: p(0.5, 0.1, 0.8), edge: p(0.45, 0.14, 1.2), lower: p(0.8, 0.7, 1),
    emission: p(1.3, 1, 2.2), shimmer: p(0.08, 0, 0.12), rate: p(1.2, 0.8, 1.6),
    /** The edge cohort's beat on the shared pulse. */
    pulse: p(0.35, 0, 0.5),
  },
  /** L3.5 inner: the hollow's faint fill. */
  inner: { minAlpha: p(0.04, 0.02, 0.07), maxAlpha: p(0.1, 0.05, 0.14) },
  /** L3.5 band, up the crystal: alpha gain at its crest, speed in heights per second, period in heights, half-width a share of the period. */
  band: { gain: p(1.2, 0, 2), speed: p(0.18, 0.05, 0.4), period: p(1.6, 0.8, 2.5), width: p(0.16, 0.08, 0.32) },
  /** L3.5 hotThreshold: seeds above it step to the hot colour where the light crowds (edges, band). */
  hotThreshold: p(0.94, 0.8, 0.97),
  /** The glint: the edge cohort's alpha gain where the light runs. */
  glint: { gain: p(2.5, 1, 4) },
  /** The holographic shift at the rim, cyan to magenta by seed: low. */
  chroma: p(0.18, 0, 0.5),
  /** An unlit crystal's grains: their light and alpha (its edge cohort's luminance stays a third of the lit's at most). */
  unlit: { emission: p(0.65, 0.3, 0.8), alpha: p(0.7, 0.5, 1) },
  /**
   * L9.7 light scene: on paper the grains multiply toward their colour (deep violets in the light palette);
   * these scale their alpha there, lit, unlit and floor (L3.5's light.particleDensity), so the hollow body
   * still reads as a stain of grains and the unlit one stays the fainter.
   */
  light: { lit: p(4, 1, 6), unlit: p(3, 1, 6), floor: p(3, 1, 6) },
  /**
   * The floor: the projector pads and the focus ring as rings of light grains, not lines. Grains per ring
   * (the pads' inner and outer, the focus ring), their radial σ (world units, the pads' radii are today's
   * pad.inner and pad.outer, their alphas pad.innerAlpha, pad.outerAlpha and pulse.alpha), their light,
   * shimmer and beat on the shared pulse, and the focus ring's hot step (seeds above it run pale). Each ring
   * is a derby volume, the outer halo's band lifted into 3D (crystal-grains.ts `derby`): its grains spread
   * `volume.across` either side of it and rise up to `volume.up` off the floor at its middle (world units;
   * the focus ring's grow with its radius, as its jitter does).
   */
  floor: {
    count: { inner: p(70, 40, 260), outer: p(100, 50, 360), focus: p(160, 80, 480) },
    jitter: p(0.0012, 0.0006, 0.003),
    volume: { across: p(0.012, 0, 0.02), up: p(0.02, 0, 0.04) },
    emission: p(1.1, 0.8, 1.6), shimmer: p(0.25, 0, 0.4), pulse: p(0.3, 0, 0.5),
    hotThreshold: p(0.5, 0.3, 0.9),
  },
});

/**
 * Colour roles, all existing palette names (colours are named only in look files). Deeper and more purple,
 * not pink (the owner's request, 2026-12-15: "too pink ... push the crystals into a deeper and more purple
 * hue"): the pads and the focus ring take cyber.violet (#905CFF) in place of crystal.edge's pale lavender
 * (dial.lit's magenta before). The grains' ramp is deep to bright, as L3.5's amber to gold: lit,
 * crystal.tintUnlit (#3C14A8) to cyber.violet; unlit, crystal.tintUnlit to crystal.edgeUnlitVivid. The hot
 * step is crystal.edge's pale lavender, not white (the owner's standing "no white dots"). The rim shift
 * runs from the L1.4 rim-glow cyan to dial.lit's violet-magenta (rim-glow magenta's pink before), at a lower strength.
 */
export default Object.freeze({
  ...grown,
  colours: Object.freeze({
    ...grown.colours,
    edge: 'cyberViolet',
    grainDeep: 'crystalTintUnlit', grainBright: 'cyberViolet', grainHot: 'crystalEdge',
    grainDeepUnlit: 'crystalTintUnlit', grainBrightUnlit: 'crystalEdgeUnlitVivid',
    chromaCyan: 'rimGlowCyan', chromaMagenta: 'dialLit',
  }),
});
