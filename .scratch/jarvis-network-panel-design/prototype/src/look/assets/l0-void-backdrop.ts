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
 *   arcs' band, the meridians' fan and bow, the antipode fade). Marked with chosen() below: a
 *   Param with no range and the flag `chosen: true`, so no reader takes one for the spec's [P].
 * - `deviation`: two of D8's attenuation numbers that the build does not use (below), also
 *   chosen(), awaiting a ruling.
 *
 * WHY TWO OF D8'S FADE NUMBERS ARE NOT USED. D8 writes the horizon fade smoothstep(-0.55, 0.1, d.y)
 * and the disc fade 1 - 0.85 * smoothstep(0.55, 0.95, dot(d, disc)). The panel's camera always looks
 * DOWN at the disc's centre (polar angle 0.18 to 1.2 rad, a vertical field of view of 30 to 33
 * degrees). Every direction on screen therefore lies within about 24 degrees of the direction to the
 * disc's centre (a dot of 0.91 or more), so D8's disc fade holds every line at 0.15 to 0.17 of its
 * alpha everywhere on screen, at every camera the controls allow. At rest every direction on screen
 * also has d.y between -0.39 and -0.80, so D8's horizon fade gives at most 0.15 at the top of the
 * frame. Together they leave at most 0.03: no line shows at rest at any alpha in the permitted
 * range. (Measured with D8's numbers and alpha 0.18, SwiftShader: the lines lift the void's
 * brightest pixel by 0.00026 at rest, 0.00036 at polar 1.2 and 0 facing the convergence point,
 * about one 8-bit step; with these numbers, 0.0039, 0.0035 and 0.0040.) The build keeps each fade
 * doing what D8 says it is for, and keeps D8's numbers where it can: the horizon fade starts at
 * D8's -0.55 (so the lines are gone before they reach the convergence point, at d.y -0.57: they
 * converge TOWARD it and never meet in view) and is whole by the `deviation` value -0.4, not D8's
 * 0.1; the disc fade keeps D8's share 0.85 over a cone of 4.4 to 17 degrees about the disc's centre
 * (`deviation`), not 18 to 57. The zenith fade is D8's unchanged.
 *
 * THE CONVERGENCE POINT'S CONVENTION. Azimuth 200, elevation -35 is read in three.js's Spherical
 * convention (Vector3.setFromSphericalCoords, the convention of the panel's own camera orbit:
 * azimuth 0 points along +z, where the rest camera sits, and turns toward +x). The point is then
 * below the horizon on the far side of the disc from the rest camera: "below and behind the disc",
 * D8's words. (glsl.ts lookDirection's convention, azimuth 0 looking down -z, would put the same
 * numbers behind the viewer.) A meridian's great circle runs on through the point's antipode; that
 * half fades by dot(d, point), as glsl.ts lookMeridianPx says.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';
import type { Param } from '../param.ts';

/**
 * A value the builder chose where the spec names no number: a Param with no range (so the asset
 * test holds it like any other) and `chosen: true`. A local marker until the look core has one.
 */
const chosen = (value: number): Param & { readonly chosen: true } => Object.freeze({ ...p(value), chosen: true as const });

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
      alpha: p(0.18, 0.08, 0.28),
      /** D6 M02: "faint x 1". */
      emission: emit('faint', p(1)),
      /** D8: a 1.0 CSS px core (0.75 to 1.5) and a 1.5 px smooth falloff. */
      widthPx: p(1.5, 0.75, 1.5),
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
      /**
       * D8: two curves within this many px lift toward wireHot, "at most 1.5x" in linear luminance,
       * so the lift's range is 1 to 1.5. 1.25: at 1.5 the crossings set the measured peak and held
       * the line alpha near 0.15; at 1.25 the line keeps D8's default alpha 0.18 under the cap.
       */
      crossingPx: p(3),
      crossingLift: p(1.25, 1, 1.5),
      /** D8: the horizon fade smoothstep(-0.55, 0.1, d.y) starts here (its end is under `deviation`). */
      horizonFrom: p(-0.55),
      /** D8: the disc fade's share, 1 - 0.85 * smoothstep(...) (its edges are under `deviation`). */
      discFade: p(0.85),
      /** D8: the zenith fade 1 - smoothstep(0.6, 1.0, d.y). */
      zenithFrom: p(0.6),
      zenithTo: p(1.0),
      /** D8: the curves turn with the void's hue-drift clock by at most 0.02 rad. */
      drift: p(0.01, 0, 0.02),
      /**
       * D8's cap: a wireframe pixel is at most this share of a faint catalogued star, which D8 names
       * as toolGreenFaint at alpha 0.4 (D8's range 25 to 50%): 0.4, the share D14's Accept cell and
       * D12 rank 6 name. The look report (index) and the section (measured pixel) assert both.
       */
      luminanceCap: p(0.4, 0.25, 0.5),
      capAlpha: g(0.4),
    },
    /** The builder's placement choices (see the header): D8 names no number for any of them. */
    placement: {
      /** Which way family A's pole leans: an azimuth in degrees, in the layout's convention. */
      poleAzimuthDegrees: chosen(118),
      /** The arcs' sine-latitudes about that pole lie between these two; the seed spaces them unevenly. */
      arcFrom: chosen(-0.92),
      arcTo: chosen(0.3),
      /** The meridians' planes fan between these two turns about the point, in degrees; the seed spaces them. */
      fanFromDegrees: chosen(-75),
      fanToDegrees: chosen(-25),
      /** How far a meridian bows sideways at most (glsl.ts lookMeridianPx `bend`), either way. */
      bend: chosen(0.45),
      /**
       * A meridian's great circle runs on through the point's antipode: that half fades out, by
       * dot(direction, point) from `from` (gone) to `to` (whole), as glsl.ts lookMeridianPx says.
       */
      antipodeFadeFrom: chosen(0),
      antipodeFadeTo: chosen(0.35),
    },
    /** The two D8 fade numbers the build does not use (see the header). */
    deviation: {
      /** The horizon fade smoothstep(wire.horizonFrom, to, d.y) is whole here. D8 writes 0.1. */
      horizonTo: chosen(-0.4),
      /** The disc fade 1 - wire.discFade * smoothstep(from, to, dot(view, toward the disc's centre)). D8 writes 0.55 and 0.95. */
      discFrom: chosen(0.955),
      discTo: chosen(0.997),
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
