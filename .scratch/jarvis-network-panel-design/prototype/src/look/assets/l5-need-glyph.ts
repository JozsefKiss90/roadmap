/**
 * L5.2 need-glyph: its tunable numbers (spec revision 3, D4 and D10), as data. The factory
 * (src/assets/l5-need-glyph/factory.ts) draws with these and hard-codes none of them.
 *
 * Ticket 37 ports the direction frame's `needWires` (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40): every need is a
 * wire octahedron in `need.wire`, drawn through `look.lines` as one line object (two calls).
 *
 * `[designed: 37]` (the frame draws every need alike; the owner reviews these on the stage capture):
 * - Served (status 1) is the frame's wire, 1 px at 0.9, with a faint halo and a CORE: three short
 *   axes through the centre (vertical, and the two equator diagonals) that grow from the centre as the
 *   need fills, over FILL_S. An unserved need is the hollow wire alone, at a lower alpha, with no halo.
 *   So the two differ without colour: in brightness, and in form (a core or none).
 * - Hover and focus: the octahedron grows by `highlight` and its wire lifts to `onAlpha` with a halo.
 * - The legend: receded (level 1) and dimmed (level 2) scale every alpha by `recede` and `dim`.
 * - Light theme, low tier: the same lines (the scene is identical in both themes; D6).
 *
 * v4 (the owner's recolour, 2026-12-07: "increase the size of the need symbols and make them more
 * luminous and vibrant"): need.vivid, a more saturated electric blue than the frame's need.wire; the
 * octahedron about 1.5× larger (its plan footprint, a diamond of 2·h², stays under a lit tool voxel's
 * 0.075², so the tools keep the largest marks); a wider, brighter wire and halo; and the wire joins the
 * bloom layer, where the source pass draws it at `bloomEmission` for a soft glow. The screen emission
 * stays 1: need.vivid's blue channel is already full, and above 1 it would clip and drift toward cyan
 * (D12's note). Served and unserved still differ without colour: brightness, and a core or none.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l5-need-glyph',
  code: 'L5.2',
  family: 'M05',
  colours: { wire: 'needVivid' },
  params: {
    /**
     * The octahedron's half-size on the equator, world units: the frame's 0.035 [S0] × 1.49 (the owner's
     * recolour). The top of the range keeps its plan footprint (2·h²) under a lit tool voxel's 0.075².
     */
    halfSize: p(0.052, 0.045, 0.053),
    /** Its vertical half-height (the half-size × 1.4), world units. */
    halfHeight: p(0.0728, 0.063, 0.0742),
    /** D4: the need wire's width, CSS px (±0.25 of the frame's 1): wider since the recolour, to read brighter. */
    widthPx: p(1.2, 0.75, 1.25),
    /** D4: a served need's wire alpha (±0.1 of the frame's 0.9): raised by the recolour. */
    servedAlpha: p(0.97, 0.8, 1.0),
    /** [designed: 37] a served need's halo alpha (D4: halo alphas 0 to 0.18): raised by the recolour, still under onHaloAlpha. */
    servedHaloAlpha: p(0.15, 0.06, 0.18),
    /** [designed: 37] an unserved need's wire alpha: dimmer than served, still readable over the disc (raised by the recolour). */
    unservedAlpha: p(0.62, 0.35, 0.65),
    /** [designed: 37] the served core's alpha (raised by the recolour). */
    coreAlpha: p(0.9, 0.6, 0.95),
    /** The wire's emission on screen: 1, need.vivid's blue channel is full (see the header). */
    emission: p(1),
    /**
     * The wire's emission in the bloom source pass (the recolour): need.vivid's luminance (0.41) times
     * this clears the bloom threshold (0.75), so the wire glows softly; the screen keeps `emission`.
     */
    bloomEmission: p(2.05, 1.9, 3),
    /** [designed: 37] how far the full core reaches, as a share of the octahedron's half-size and half-height. */
    coreReach: p(0.6, 0.4, 0.8),
    /** [designed: 37] hover and focus: the octahedron's scale (1.3 as v1), its wire alpha and its halo alpha. */
    highlight: p(1.3, 1.15, 1.45),
    onAlpha: p(1.0, 0.9, 1.0),
    onHaloAlpha: p(0.18, 0.1, 0.18),
    /** [designed: 37] the legend: every alpha × recede when another entry is hovered, × dim when another kind is isolated. */
    recede: p(0.55, 0.4, 0.7),
    dim: p(0.28, 0.15, 0.4),
    /** The halo is drawn this many times the core's width (the kit's ink default). */
    haloScale: p(3, 2, 4),
    /** The coverage filter's width, device px (as every vector line). */
    filterPx: p(1),
    /** The alpha lift on an sRGB-encoded target (as every vector line). */
    encodedAlphaPower: p(0.7),
    /** The reveal (L9.3): a mark grows from this share of its size to all of it, eased (kit/reveal.ts). */
    revealFloor: g(0.3),
  },
  fixed: {
    kit: 'look.lines',
    silhouette: 'wire octahedron; a served one has a three-axis core',
    blending: 'normal',
    bloom: 'the wire, cores and halo, on the bloom layer at bloomEmission (the owner\'s recolour, 2026-12-07; D5 names the semantic marks)',
    depthWrite: false,
  },
  notes: [
    'One line object for every need (one colour group, need.vivid): two draw calls, the cores and the halo; two more in the bloom source pass.',
    'Picking: an invisible instanced octahedron per need (userData.ids by instance), which draws nothing.',
  ],
});
