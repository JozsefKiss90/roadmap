/**
 * L3.1 authority-rings: its numbers from the redesign's vector-line table (spec D9), as data. The
 * three guide rings become weighted lavender vector lines with a halo: a core width and alpha per
 * ring, falling off outward with authority, a halo on the three ring lines only, and the ticks and
 * the groove lines below them. The factory (src/assets/l3-authority-rings/factory.ts) draws with
 * exactly these; the geometry (radii, tick steps and lengths, the groove's inset) is not here,
 * because the redesign does not touch it.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p } from '../param.ts';

/** D9: the halo's alpha may be tuned in 0.06 to 0.2, whichever ring it is on. */
const halo = (value: number) => p(value, 0.06, 0.2);

export default defineAssetLook({
  id: 'l3-authority-rings',
  code: 'L3.1',
  family: 'M03',
  colours: {
    /** D5 (owner decision O2, taken provisionally): ringIvory goes to the cool family. */
    core: 'cyberLavender',
    halo: 'cyberLavender',
  },
  params: {
    /**
     * D9's table, inner ring outward: core width in CSS px, core alpha, halo alpha. The alphas and
     * halo alphas are D9's values. The widths are tuned inside D9's ranges to spread the ladder (1.75 /
     * 1.25 / 0.85 px in place of 1.5 / 1.25 / 1.0): in the composed panel at DPR 1 the composer's
     * linear-light blend brings the three alphas close on screen, so the width has to carry the
     * order. The groove goes to the bottom of its range (0.5 px), so that where it runs into its
     * ring at DPR 1 the two do not fuse into one heavier band.
     */
    ring160: { widthPx: p(1.75, 1.25, 2.0), alpha: p(0.85), haloAlpha: halo(0.14) },
    ring280: { widthPx: p(1.25, 1.0, 1.6), alpha: p(0.7), haloAlpha: halo(0.11) },
    ring360: { widthPx: p(0.85, 0.75, 1.25), alpha: p(0.55), haloAlpha: halo(0.08) },
    /** The degree scale's ticks, and the groove line inside each ring: no halo. */
    ticks: { widthPx: p(1.0, 0.75, 1.25), alpha: p(0.45) },
    groove: { widthPx: p(0.5, 0.5, 1.0), alpha: p(0.3) },
    /** The halo is drawn this many times the core's width. */
    haloScale: p(3, 2, 4),
    /**
     * M03's edge emission (D6): the glow level, scaled in 0.4 to 1.0. The rings never bloom, so this
     * only multiplies the colour. At the top of the range the r 160 ring's D12 index is just inside
     * its 0.30 to 0.50; the family default 0.6 would leave it near 0.19.
     */
    emission: emit('glow', p(1.0, 0.4, 1.0)),
    /** Under any focus everything is multiplied by this, and eases there at this rate per second: kept. */
    focusShare: g(0.3),
    fadeRate: g(6),
    /**
     * The width, in device pixels, of the box each fragment's coverage is integrated over: 1 is the
     * exact area a line covers of a pixel. Not a spec number; it has no range to tune in.
     */
    filterPx: p(1),
    /**
     * Where a line is drawn straight to an sRGB-encoded target (the canvas: the low tier), every alpha
     * it writes is raised to this power, so that the line, its edge pixels and its halo land on screen
     * where the composer's linear-light blend puts them on the high tier. 1 / 2.2 (0.45) is exact over
     * black and overshoots over the lit plate; 1 is no lift. Chosen by measuring both tiers in the
     * composed panel. Not a spec number: it has no range to tune in.
     */
    encodedAlphaPower: p(0.7),
  },
  fixed: {
    /** D9: on the plane at the rings' existing lift, depth test on, depth write off, never on the bloom layer. */
    depthTest: true,
    depthWrite: false,
    bloom: false,
    /** Width is in CSS px times the device pixel ratio, constant on screen (LineMaterial's worldUnits: false). */
    worldUnits: false,
    /** How the edges are antialiased: coverage computed in the fragment shader, not alphaToCoverage (see notes). */
    antialias: 'analytic coverage',
  },
  notes: [
    'One draw for all the cores and one for the halo (D18): width and alpha vary per segment through an instanced attribute, which three\'s LineMaterial (one linewidth per object) cannot do, so the material is the asset\'s own ShaderMaterial on a LineSegmentsGeometry, with the same screen-space expansion.',
    'D9 asks alphaToCoverage under MSAA. These lines are translucent (alpha 0.08 to 0.85) and 0.75 to 1.5 px wide: four coverage samples would quantise both, and the low tier has no multisampled buffer. The fragment shader computes the exact pixel coverage instead, on both tiers and at every DPR.',
    'D9 gives the ticks one alpha (0.45) and the grooves one (0.3): today\'s per-ring and major/minor tick strengths go.',
  ],
});
