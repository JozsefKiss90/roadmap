/**
 * L4.1 cluster-cartouche v4 (ticket 35, spec revision 3 D7): the holographic obsidian crystal's
 * numbers, as data. The factory (src/assets/l4-cluster-cartouche/factory.ts) draws with these and
 * hard-codes none of them; L5.3 cluster-icon wraps that factory and so draws with them too.
 *
 * [S0] values are the direction frame's (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40, `crystals`), with D7's ranges
 * (h and w ±15 %, every alpha ±0.1, line widths ±0.25 px). The states the frame does not show
 * (hover, focus, dim, the glint and the focus sweep) are designed in the same language and marked
 * `[designed: 35]` (D0): the owner reviews them.
 *
 * v5, recolour 2 (the owner's second request, 2026-12-07: "The Inactive cluster obsidians are very
 * pale. Increase their contrast and hue."): the unlit crystal draws in roles of its own, leaving the
 * frame-pinned crystal.edgeUnlit, crystal.interior and crystal.tint to the history: a deeper, more
 * saturated violet edge (crystal.edgeUnlitVivid), a darker, more tinted interior
 * (crystal.interiorUnlit) and a less washed-out glass tint (crystal.tintUnlit, still times
 * `tintUnlit`). The lit crystal is unchanged, and the unlit stays far quieter than it (its edge a
 * third of the lit edge's luminance at most, off the bloom layer, at the smaller size).
 *
 * Still v5, recolour 3 (the owner's third request, 2026-12-07: "Remove the small white dots from the
 * active obsidian cluster gems."): the lit crystal's vertex nodes and interior specks are gone, with
 * their numbers (`node`, `speck`, the points' render order) and the crystal.speck role. crystal.node
 * stays, as the glint's colour.
 *
 * v6, the master crystal (the owner's request, 2026-12-07: "Improve the quality of the obsidian
 * cluster gems. ... I want sharp edges, shiny surfaces and a slight glow effect. All cluster gems
 * should be homogenous in shape. Create one master asset, then replace them all."), after the
 * reference screenshots/jarvis/Screenshot from 2026-12-01 15-10-27.png: every gem is the kit's
 * MASTER_CRYSTAL (src/assets/kit/crystal.ts) at its lit or unlit size, no longer a hull seeded by
 * its cluster id. The glass is shaded as polished obsidian (look's lookCrystalShine): `shine` below.
 * Sharper edges: the lit edge's alpha to the top of its range, and the edges on a crystal's far side
 * faded (`edge.back`). A slight glow: the lit edges' halo
 * and their share of the bloom raised. Colours and sizes are v5's.
 *
 * v7 (the owner's request, 2026-12-07, approved in advance: the inactive cluster obsidians "as bright
 * as they are when selected in the legend and, when selected, ... even brighter"): an unlit crystal
 * rests with its edges `states.unlitRest.widthPx` wider and their alpha times `states.unlitRest.alpha`,
 * and its glass times `states.unlitRest.face`: what a legend highlight gave it; a hover, focus or legend
 * highlight adds the same gains again.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l4-cluster-cartouche',
  code: 'L4.1',
  family: 'M04',
  colours: {
    interior: 'crystalInterior', tint: 'crystalTint',
    /** Recolour 2: the unlit crystal's glass (crystal.interior and crystal.tint before). */
    interiorUnlit: 'crystalInteriorUnlit', tintUnlit: 'crystalTintUnlit',
    /** Recolour 2: the unlit crystal's edge, crystal.edgeUnlitVivid (crystal.edgeUnlit before). */
    edge: 'crystalEdge', edgeUnlit: 'crystalEdgeUnlitVivid',
    /** The glint's colour and, since v6, the glass's highlight (also the lit crystal's vertex nodes' before recolour 3). */
    node: 'crystalNode',
  },
  params: {
    /** [S0] D7: height and width in world units, lit and unlit (±15 %); the foot stands this high on the gem slot. */
    size: {
      lit: { h: p(0.52, 0.442, 0.598), w: p(0.095, 0.08075, 0.10925) },
      unlit: { h: p(0.34, 0.289, 0.391), w: p(0.065, 0.05525, 0.07475) },
      base: p(0.03),
    },
    /** [S0] D7: a hull edge is drawn where its two facets meet at more than this, degrees. */
    edgeThresholdDeg: p(1),
    /** [S0] D7: the back pass's alpha plus its Fresnel share, then the front's. Neither writes depth. */
    back: { alpha: p(0.7, 0.6, 0.8), fresnelAlpha: p(0.1, 0, 0.2) },
    front: { alpha: p(0.4, 0.3, 0.5), fresnelAlpha: p(0.45, 0.35, 0.55) },
    /** [S0] D6: an unlit crystal's tint is its tint role (crystal.tintUnlit since recolour 2) times this. */
    tintUnlit: p(0.55, 0.45, 0.65),
    /** [S0] D7: render orders of the back pass and the front pass. */
    renderOrder: { back: p(5), front: p(6) },
    /** [S0] D4: the hull edges, lit and unlit: width (CSS px), alpha, halo alpha and the line's emission. */
    edge: {
      lit: { widthPx: p(1.25, 1, 1.5), alpha: p(0.85, 0.65, 0.85), haloAlpha: p(0.12, 0, 0.18), emission: p(0.9) },
      unlit: { widthPx: p(1, 0.75, 1.25), alpha: p(0.6, 0.5, 0.7), haloAlpha: p(0.03, 0, 0.18), emission: p(1) },
      /**
       * [designed: v6] Sharp edges: an edge on the far side of a crystal (both its facets turned from
       * the camera, seen through the glass) draws at this share of its alpha and halo, so the near
       * facets and the outline read crisp instead of a mesh of every edge.
       */
      back: p(0.22, 0, 1),
    },
    /** [S0] D7, D4: the projector pad under a lit crystal: two rings on the floor (world units), their alphas. */
    pad: { inner: p(0.085), outer: p(0.12), y: p(0.004), widthPx: p(1, 0.75, 1.25), innerAlpha: p(0.6, 0.5, 0.7), outerAlpha: p(0.3, 0.2, 0.4), segments: p(32) },
    /**
     * [designed: 35] The lit edges are bloom members (D5), but the frame's crystals
     * were drawn with none and keep crisp edges: into the bloom source they put this share of their
     * light. The glint puts in all of its own.
     */
    bloomShare: p(0.6, 0, 1),
    /**
     * [designed: v6] Polished obsidian (look's lookCrystalShine): a facet facing the key light
     * flashes whole in crystal.node, `strength` times, its highlight `power` sharp; `facetContrast`
     * mixes from the frame's cut-stone values (0) to one clean light value per facet (1), so
     * neighbouring facets meet at a hard step; `sky` is the soft sheen of facets that mirror the sky.
     * An unlit crystal shines `unlit` as much: it stays far quieter than a lit one.
     */
    shine: { strength: p(0.9, 0.2, 0.9), power: p(10, 8, 64), facetContrast: p(0.8, 0, 1), sky: p(0.3, 0, 0.6), unlit: p(0.4, 0, 1) },
    /**
     * [designed: 35] The states the frame does not show. Hover widens a crystal's edges by
     * `hoverWidthPx` and raises their alpha by `hoverAlpha` (held to 1), and lifts its glass by
     * `hoverFace`; focus does the same, further. A focus elsewhere dims every mark of a crystal to
     * `dim` of itself ([G] v1's 0.3): the glass's colour (its alpha is kept, so it stays dark glass),
     * edges and pad.
     */
    states: {
      hoverWidthPx: p(0.5, 0, 1), focusWidthPx: p(0.75, 0, 1),
      hoverAlpha: p(1.25, 1, 1.5), focusAlpha: p(1.35, 1, 1.5),
      hoverFace: p(1.3, 1, 1.6), focusFace: p(1.45, 1, 1.6),
      dim: g(0.3),
      /** v7 [designed: owner 2026-12-07]: an unlit crystal at rest as bright as a hovered one was (hoverAlpha, hoverFace). */
      unlitRest: { alpha: p(1.4, 1, 1.5), face: p(1.3, 1, 1.6), widthPx: p(0.5, 0, 1) },
    },
    /**
     * [designed: 35] The glint, re-expressed (D7): ONE travelling bright edge. Each lit crystal glints
     * once every `period` seconds ([G] v1's 9 s), the lit crystals in turn round the ring, so one
     * bright edge travels from crystal to crystal. On its crystal it slides up the hull edge that
     * rises most, a stretch `length` of that edge long, over `travel` of the crystal's turn, fading in
     * and out. Drawn in crystal.node. Off under reduced motion and on the low tier, as v1's sparkle.
     */
    glint: { period: g(9), travel: p(0.8, 0.5, 1), length: p(0.35, 0.2, 0.5), widthPx: p(1.75, 1.25, 2.25), alpha: p(1, 0.8, 1), haloAlpha: p(0.18, 0, 0.18) },
    /**
     * [designed: 35] The focus sweep, re-expressed (D7): a pad-ring pulse. When a crystal is focused,
     * one ring in crystal.edge grows from the pad's inner ring to `to` (world units) over `trace`
     * seconds ([G] v1's 0.9 s), fading out as it goes. Not drawn under reduced motion (v1's sweep
     * was instant there).
     */
    pulse: { trace: g(0.9), to: p(0.22, 0.15, 0.3), widthPx: p(1.25, 1, 1.5), alpha: p(0.9, 0.6, 1) },
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
  },
  fixed: {
    blending: 'normal',
    /** D5, D7: the lit hull edges and the glint are on the bloom layer; the glass, the pad and the unlit edges never are. */
    bloom: 'lit edges and glint only',
  },
  notes: [
    'v4 replaces the v3 rose gem completely: no gem* palette key is read.',
    'The pad rings share the lit edges\' line object (one colour group, D16); in the bloom source pass that object draws its edges alone (userData.bloomSource).',
  ],
});
