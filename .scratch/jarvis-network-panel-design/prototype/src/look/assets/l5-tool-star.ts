/**
 * L5.1 tool-star: the numbers of the star's own shader (spec D6 row M05, D12, D14 row L5.1), shared
 * by every standing status the one factory draws. What differs per status is in that status's own
 * file (l6-implemented, l6-raised, l6-catalogued, l6-faint, l6-retired); the factory
 * (src/assets/l5-tool-star/) and its forms table read all six.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l5-tool-star',
  code: 'L5.1',
  family: 'M05',
  colours: {
    core: 'toolGreenCore', hot: 'toolGreenHot', edge: 'toolGreenEdge',
    catalogued: 'toolGreenCatalogued', faint: 'toolGreenFaint', retired: 'statusRetired',
  },
  params: {
    /**
     * The facet edge's width in CSS px, constant on screen (D14: 1.0 px by fwidth). Before, the edge
     * was 0.05 of the facet in barycentric units, so it grew with the star and had no width in pixels.
     */
    edgeWidthPx: p(1.4, 0.75, 1.4),
    /**
     * The edge's antialiasing falloff beyond its core, in CSS px, scaled like the core by the pixel
     * ratio and the target's share, so the line is the same width in CSS px at every DPR. The spec
     * does not name it; the range is the builder's (below 0.5 the line stair-steps at DPR 1).
     * `edgeWidthPx` is the core: the line's half-coverage width is core + feather.
     */
    edgeFeatherPx: p(0.6, 0.5, 1),
    /**
     * On a star only a few pixels across the edge would cover the whole facet and fill the crystal
     * in the edge colour. So the line's reach into a facet (half its core plus its feather) is held
     * to at most this share of the star's facet inradius on screen (one value per star, from its
     * projected size, so a facet seen edge-on keeps the star's line). It never binds in the close
     * views. Not named by the spec; the range is the builder's.
     */
    edgeReachShare: p(0.5, 0.33, 0.75),
    /**
     * The feather of a narrowed line never drops below this, in device pixels of the target drawn,
     * so a small star's outline stays closed instead of breaking into sub-pixel strokes. Not named by
     * the spec; the range is the builder's.
     */
    edgeFeatherFloorPx: p(1, 0.75, 1.25),
    /**
     * An implemented star too small for its full line keeps its coverage: its face moves toward its
     * edge (colour and alpha) by this gain times what the line was narrowed by (1 - narrow), up to
     * the whole way, so at panel scale it is a solid green point, never a hollow outline. Nothing
     * moves in the close views (no narrowing). Not named by the spec; the range is the builder's.
     */
    smallFillGain: p(2, 1, 3),
    /**
     * D6 M05 "Fresnel": an implemented facet seen edge-on is this much brighter than one seen
     * face-on. New: the face had no view term. The spec proposes 0.3; 0.5 (its top) keeps a rim
     * gradient on the darker face. Applied to the implemented face only, so no other status's face
     * can rise above its edge.
     */
    edgeOn: p(0.5, 0, 0.5),
    /** The Fresnel term's power: a shader constant the spec does not name. */
    edgeOnPower: p(2),
    /**
     * The one boost of a hovered, a focused and a legend-highlighted star's edge, over its resting
     * strength (D12 rank 1: a focused mark's index in 1.1 to 1.4). Today it is 1.5.
     */
    focusBoost: tuned(1.5, 1.25, 1.1, 1.4),
    /** The same star's core lift and its size over the resting one: kept. */
    focusCore: g(1.4),
    focusSize: g(1.25),
    /**
     * The soft glow inside an implemented star's edges, as a share of the edge (high tier only), and
     * its reach into the facet: kept. It lifts the reference and the focused mark alike (x1.12 at the
     * edge on the high tier), so it is left out of the D12 indices; the look report names it.
     */
    innerGlow: g(0.12),
    innerGlowReach: g(0.3),
    /** An unlit facet's shade runs from this to 1 with the fixed light: kept. */
    shadeFloor: g(0.4),
  },
  fixed: {
    /** One InstancedMesh for every star, on the bloom layer whole, as today (D12 "Bloom: yes [G]"). */
    instanced: true,
    bloom: 'all',
    /** Blending and depth as today (D6 M05): normal blending, depth test and depth write on. */
    blending: 'normal',
    depthWrite: true,
  },
  notes: [
    'Hover, focus and a legend highlight are one flag and one boost (lead decision, provisional): a separate hover level would be a new distinction.',
    'The dim of unrelated stars under a focus (opacity 0.3, edge 0.4, height 0.65) is a state rule and stays in the factory.',
  ],
});
