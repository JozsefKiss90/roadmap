/**
 * L0.1 void-backdrop: its numbers from the redesign (spec D6 rows M01 and M02, D8, D12 ranks 6 and
 * 7, D14 "L0 Environment"), as data. The factory (src/assets/l0-void-backdrop/factory.ts) draws with
 * these and hard-codes none of them.
 *
 * Two parts in one draw: the void itself (M01) and the background wireframe (M02), which the void's
 * own fragment shader draws from the direction of each fragment on the sphere.
 *
 * THREE KINDS OF NUMBER live here, and only the first kind carries a range:
 * - `void` and `wire`: the values D6, D8 and D14 give, with the spec's range where it gives one
 *   (p(value, min, max)), or the spec's single value (p(value)), or today's value (g(value)).
 * - `placement`: the builder's own choices where D8 names no number (where the pole leans, the
 *   arcs' band, the meridians' fan and bow, the fade near the convergence point). Single values,
 *   no range: no reader should take them for the spec's.
 * - `deviation`: two of D8's attenuations, whose literal numbers the build does not use (below).
 *   Single values, no range, awaiting a ruling.
 *
 * WHY D8'S FADE NUMBERS ARE NOT USED. D8 writes the horizon fade smoothstep(-0.55, 0.1, d.y) and the
 * disc fade 1 - 0.85 * smoothstep(0.55, 0.95, dot(d, disc)). The panel's camera always looks DOWN at
 * the disc (polar angle 0.18 to 1.2 rad, a vertical field of view of 30 degrees): at rest every
 * direction on screen has d.y between -0.38 and -0.87 and lies within 24 degrees of the disc's
 * centre (a dot of 0.92 or more). With D8's numbers the two fades multiply to 0.03 or less
 * everywhere in the panel at rest, so no line shows at any alpha in the permitted range (measured:
 * the void alone, 0.0028, is all that L0.1 then draws at rest). The fades are kept, each doing what
 * D8 says it is for, with the numbers in `deviation`; the zenith fade is D8's unchanged.
 *
 * THE CONVERGENCE POINT'S CONVENTION. Azimuth 200, elevation -35 is read in the layout's convention
 * (glsl.ts lookDirection: azimuth 0 looks down -z, the rest camera's own view, turning toward +x).
 * The point is then below the horizon on the far side of the viewer: at rest the meridians the
 * camera sees are the half that sweeps up and away beyond the disc toward the point's antipode, a
 * vanishing direction above the top of the frame. Read in three.js's Spherical convention instead,
 * the same numbers put the point near the middle of the rest view, under the disc, where every
 * meridian would leave the disc's hub as a ray: the "second network" the lead ruled out.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l0-void-backdrop',
  code: 'L0.1',
  family: 'M01',
  alsoFamily: 'M02',
  colours: {
    /** M01: the absolute void at the poles, its deep violet at the horizon, the far-side glow. */
    base: 'cyberVoid',
    horizon: 'cyberVoidViolet',
    glow: 'voidGlow',
    /** Away from the view axis the void falls to this (the term is v1's, unchanged). */
    vignette: 'voidVignette',
    /** M02: the wireframe, and the colour a crossing lifts toward. */
    wire: 'cyberWire',
    wireHot: 'cyberWireHot',
  },
  params: {
    void: {
      /** The far-side glow's share of the mix (D6 M01, D14): 0.4 today. Off on the low tier, as today. */
      glow: tuned(0.4, 0.15, 0.08, 0.25),
      /** D6 "voidGlow x 0.35": the glow colour's own strength, the look's faint level. */
      glowEmission: emit('faint', p(1)),
      /** How fast the void falls from its horizon colour to its base, by |d.y|: today's. */
      horizonFalloff: g(3.2),
      /** The glow's lobe: the power of its cosine, today's. */
      glowPower: g(5),
      /** The vignette away from the view axis: its two edges and its share, today's. */
      vignetteFrom: g(0.12),
      vignetteTo: g(0.55),
      vignetteShare: g(0.6),
      /** The hue drift, in radians, and its period in seconds: kept (D6 M01). */
      hueDrift: g(0.05),
      hueDriftPeriod: g(90),
    },
    wire: {
      /** D6 M02: line alpha 0.18 in 0.08 to 0.28. */
      alpha: p(0.22, 0.08, 0.28),
      /** D6 M02: "faint x 1". */
      emission: emit('faint', p(1)),
      /** D8: a 1.0 CSS px core (0.75 to 1.5) and a 1.5 px smooth falloff. */
      widthPx: p(1.25, 0.75, 1.5),
      featherPx: p(1.5),
      /** D8 family A: latitude-like arcs about a pole tilted from the world up axis. */
      arcs: p(5, 3, 7),
      poleTiltDegrees: p(27, 10, 30),
      /** D8: the seed of the uneven spacing. */
      seed: g(20261204),
      /** D8 family B: meridian-like curves converging toward a point below the horizon (see the header for the convention). */
      meridians: p(3, 2, 5),
      convergeAzimuthDegrees: p(200),
      convergeElevationDegrees: p(-35),
      /** D8: no more than this many curves in all. */
      maxCurves: p(10),
      /** D8: two curves within this many px lift toward wireHot; the lift is at most this factor in linear luminance. */
      crossingPx: p(3),
      crossingLift: p(1.5),
      /** D8: the zenith fade 1 - smoothstep(0.6, 1.0, d.y). */
      zenithFrom: p(0.6),
      zenithTo: p(1.0),
      /** D8: the curves turn with the void's hue-drift clock by at most 0.02 rad. */
      drift: p(0.01, 0, 0.02),
      /**
       * D8's cap: a wireframe pixel is at most this share of a faint catalogued star, which D8 names
       * as toolGreenFaint at alpha 0.4 (D8's range 25 to 50%). D12 rank 6 holds the index to 0.4 of
       * the faint star's separately; the look report and the section assert both.
       */
      luminanceCap: p(0.5, 0.25, 0.5),
      capAlpha: g(0.4),
    },
    /** The builder's placement choices (see the header): D8 names no number for any of them. */
    placement: {
      /** Which way family A's pole leans: an azimuth in degrees, in the layout's convention. */
      poleAzimuthDegrees: p(118),
      /** The arcs' sine-latitudes about that pole lie between these two; the seed spaces them unevenly. */
      arcFrom: p(-0.92),
      arcTo: p(0.3),
      /** The meridians' planes fan between these two turns about the point, in degrees; the seed spaces them. */
      fanFromDegrees: p(-75),
      fanToDegrees: p(-25),
      /** How far a meridian bows sideways at most (glsl.ts lookMeridianPx `bend`), either way. */
      bend: p(0.3),
      /**
       * The meridians fade out near both of their ends (the point and its antipode), so they sweep
       * TOWARD the point and never meet in a burst of rays: gone within `near` degrees of an end,
       * whole beyond `far`. It is not one of D8's attenuations; it keeps D8's "converging toward".
       */
      convergeFadeNearDegrees: p(25),
      convergeFadeFarDegrees: p(50),
    },
    /** D8's horizon and disc fades as the build draws them, NOT D8's numbers (see the header). */
    deviation: {
      /** The horizon fade smoothstep(from, to, d.y). D8 writes -0.55 and 0.1. */
      horizonFrom: p(-0.97),
      horizonTo: p(-0.3),
      /** The disc fade 1 - share * smoothstep(from, to, dot(view, toward the disc's centre)). D8 writes 0.85 (kept), 0.55 and 0.95. */
      discFade: p(0.85),
      discFrom: p(0.955),
      discTo: p(0.997),
    },
  },
  fixed: {
    /** Both parts are one draw of the existing sphere: no object, no texture, no loop over data. */
    oneDraw: true,
    /** The wireframe is the same on both tiers and in both themes (D8, D13). */
    sameOnLowTier: true,
  },
  notes: [
    'The colour the cap is measured against, toolGreenFaint, is named in look.materials.M02.references; this asset does not draw with it.',
    'Under reduced motion the hue and the curves hold still (uHue = 0), as today.',
    'No grain: spec D13 lists grain among what is not added.',
  ],
});
