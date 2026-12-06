/**
 * L4.1 cluster-cartouche v3: the holographic obsidian gem's numbers (spec D7, D6 row M04, D12 rank
 * 3), as data. The factory (src/assets/l4-cluster-cartouche/factory.ts) draws with these and
 * hard-codes none of them; L5.3 cluster-icon wraps that factory and so draws with them too.
 *
 * A value with a range is the spec's proposed one, tuned inside that range; a grounded value is
 * what the v2 gem drew with and is kept. A proposed value with no range is one the spec names
 * without a range, or a shading constant of the v3 shader that the spec leaves to the implementer.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l4-cluster-cartouche',
  code: 'L4.1',
  family: 'M04',
  colours: {
    interiorLit: 'gemDeep', interiorUnlit: 'gemGarnetDeep',
    faceLit: 'gemRose', faceUnlit: 'gemGarnet',
    edgeLit: 'gemEdgeTrue', edgeUnlit: 'gemEdgeTrueUnlit',
    fire: 'gemFire',
  },
  params: {
    /** D6 M04: the face's alpha in each pass; a facet edge is opaque. */
    alpha: { front: p(0.62, 0.5, 0.8), back: p(0.3, 0.2, 0.5), edge: p(1) },
    emission: {
      /** D7.5: the light a lit face gives off, and an unlit one. At the bottom of the range: the face is dark glass, the edge carries the light. */
      faceLit: emit('faint', p(0.3, 0.3, 1.0)),
      faceUnlit: emit('faint', p(0.15)),
      /**
       * D7.4, D12 rank 3: the lit edge, near the top of M04's range: its index is 0.58 (D12 asks
       * 0.55 to 0.85; the default 0.55 gives 0.42, the range's top 0.61).
       */
      edgeLit: emit('neon', p(0.76, 0.35, 0.8)),
      edgeUnlit: emit('glow', p(0.35)),
    },
    /** D6 M04: the rim's Fresnel term. */
    fresnel: { strength: p(0.6, 0.3, 0.9), power: p(3.0, 1.5, 4) },
    /** D7.1: the back pass draws its facet edges at this share of the front's. */
    backEdge: p(0.3, 0.25, 0.6),
    /** D7.2: face colour is mix(interior, faceTint, faceMix + faceMixFresnel · fresnel). */
    faceMix: p(0.35),
    faceMixFresnel: p(0.65),
    /**
     * How much of that face colour the glass shows, in each pass: the gem's body. The face is dark
     * glass seen against the void, not a lamp: its colour is the stone's own, held well under the
     * palette's, and the emission above is added to it.
     */
    body: { front: p(0.18), back: p(0.26) },
    /**
     * D7.2: the facet edge's width in CSS px, constant on screen; and its width when hovered or
     * focused. At the fine end of the range: at the rest camera a gem is some 30 px across and its
     * 49 facets a few px each, and a wider line leaves no face between the edges. Hover and focus
     * show through the wider line and the brighter face; their gains no longer widen it further.
     */
    edgeWidthPx: p(0.6, 0.6, 1.4),
    edgeWidthHotPx: p(1.0, 0.6, 1.4),
    /**
     * The hot width on a small gem (edgeThinAtPx and below), rising to edgeWidthHotPx as the gem
     * gets room: at the rest camera the full hot width filled a gem's faces with line, and its
     * inner edges keep their thinned share, so the outline and the table carry the hover.
     */
    edgeWidthHotSmallPx: p(0.9, 0.6, 1.4),
    /** The antialiasing feather beyond the edge's core, in framebuffer px. */
    edgeFeatherPx: p(0.5),
    /**
     * On a small gem the inner facet edges (crown and pavilion) are drawn at this share of their
     * coverage, rising to all of it as the gem gets room (edgeThinAtPx to edgeFullAtPx): the outline
     * (the girdle) and the table keep full strength, and the crown keeps faces between its lines.
     * The bloom source takes the same share, so a small gem puts less into the bloom.
     */
    innerEdgeSmall: p(0.25),
    /**
     * And on a gem only a few dozen FRAMEBUFFER px across (DPR 1 at the rest camera, the far side of
     * the ring at the steep polar limit) the inner edges fade out altogether, from all of that share
     * at `wholePx` to none at `gonePx`: a line that thin breaks into specks of single pixels there,
     * and the outline and the table carry the cut. Measured on each facet, like edgeThinAtPx.
     */
    innerEdgeFade: { gonePx: p(16), wholePx: p(28) },
    /**
     * The girdle band's own share of its edge lines. The band is a narrow strip (0.03 of the cut's
     * 0.68 height) whose two long edges are both lines: from the side they merge into one line about
     * twice as heavy as an inner edge. Its halves of those lines are drawn at this share; the crown's
     * and the pavilion's halves stay whole, so the girdle reads as one line of the common weight.
     */
    girdleEdge: p(0.35),
    /** How near the girdle's outline or the table's plane (in the unit cut) an edge counts as theirs. */
    outlineBand: p(0.03),
    /**
     * The edge's emission above what the screen can show widens the line (its antialiased flanks
     * fill up), which a small gem has no room for: its facets would fill up with edge. So the
     * widening fades out with the gem's size on screen, in CSS px across the gem (measured on each
     * facet, so a facet seen edge-on counts as smaller): none at `edgeThinAtPx` and below, all of it
     * from `edgeFullAtPx` up. The line's own width and its peak never change.
     */
    edgeThinAtPx: p(18),
    edgeFullAtPx: p(56),
    /**
     * D7.3: the inner fire's and the sparkle's amplitude over v2's ("capped at 0.5 of today's [P,
     * 0.3-0.8]"), and the sparkle's period in seconds (kept). Above 0.5 so a small fire can be seen
     * inside the dark glass; the specular and the channels stay capped, so nothing clips.
     */
    glint: p(0.7, 0.3, 0.8),
    glintPeriod: g(9),
    /** v2's inner fire (face-on, and toward the rim) and sparkle, which `glint` scales. */
    fire: { base: g(0.04), rim: g(0.22), rimPower: g(3), sparkle: g(1.2), sparklePower: g(60) },
    /**
     * The fire seen through the table, on the back pass (the far facets that face the eye): v2's fire
     * peak (fire.base + fire.rim) at the glint's share, times this. It is light given off inside the
     * stone, so the back pass's alpha does not thin it; the front facet's glass does, so on screen its
     * peak is glint x v2's fire peak x heart x (1 - front alpha). The range's top, 1 / (1 - 0.62),
     * is where that peak would equal glint x v2's fire peak: the inner fire never shows brighter than
     * D7.3 allows. The report gives the on-screen peak (facts heartOnScreen, fireOnScreen).
     */
    heart: p(2.6, 1, 2.6),
    /** How tightly the heart gathers on the far facets that face the eye most squarely (facing to this power), so it reads as a heart, not a lighter body. */
    heartPower: p(4),
    /** v2's hard specular glints (key, and the fill on the high tier), which `glint` scales after the D7.3 cap; and an unlit gem's share of them. */
    specular: { key: g(2.2), keyPower: g(140), fill: g(0.9), fillPower: g(70), cap: p(1), unlit: p(0.35) },
    /** How far a facet's own shade (gem.ts aShade) and the key light move its level about 1: enough that neighbouring facets differ. */
    facet: { shade: p(1.0), key: p(0.35), sky: p(0.2) },
    /**
     * No channel of the gem's own image leaves the shader above this: a brighter colour is scaled
     * down as a whole, so it keeps its hue (D7: a rose gem has rose edges, never white). The rest
     * edge's emission above it still feeds the bloom source, and the antialiased line's weight on a
     * gem with room for it. The dim factor applies AFTER this cap, so a dimmed gem really shows 0.3
     * of its undimmed colour on screen (D7.6).
     */
    channelCap: p(1),
    /** D7.6: the focus sweep's trace in seconds and the dim factor, both kept, on both passes. */
    focusTrace: g(0.9),
    dim: g(0.3),
    /**
     * v2's state gains, kept: the edge's and the whole gem's, hovered and focused; the sweep's
     * strength and half-width. `bloomMost` holds what a hovered or focused edge puts into the bloom
     * source to this many times the rest edge's: the gains show on screen (the wider line, the
     * brighter faces) but no longer swell the bloom into a blob over the gem.
     */
    states: { hoverEdge: g(0.5), focusEdge: g(0.6), hoverAll: g(0.35), focusAll: g(0.3), sweep: g(0.7), sweepWidth: g(0.14), bloomMost: p(1.3) },
    /** D7.1, D7.2: back = the gem's order, front = that + 1. */
    renderOrder: { back: p(0), front: p(1) },
  },
  fixed: {
    /** D6 M04: normal blending, premultiplied. */
    blending: 'normal, premultiplied',
    /** D7.4: the front pass is a partial member of the bloom layer; the back pass is never on it. */
    bloom: 'edges of lit gems only, through userData.bloomSource',
    /** D13 suggests alphaToCoverage on gem edges; it is off: see the notes. */
    alphaToCoverage: false,
  },
  notes: [
    'Owner decision O1, taken provisionally as the spec recommends: the opaque v2 gem gives way to D7 as v3.',
    'gemEdge and gemGlint are no longer colour roles of the gem: edges are gemEdgeTrue and gemEdgeTrueUnlit, every glint is gemFire.',
    'alphaToCoverage is off. Tried under MSAA 4 on the asset page: on a blended translucent face it turns alpha into sample coverage as well, so the faces are thinned a second time (they came out darker and more see-through, the body was lost) and the edges gained nothing over fwidth antialiasing, which is used alone.',
  ],
});
