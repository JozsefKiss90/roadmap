/**
 * L7.1 serve-arcs, v2 (spec revision 3, D2 and D11; ticket 38): its tunable numbers, as data. The
 * factory (src/assets/l7-serve-arcs/factory.ts) draws with these and hard-codes none of them.
 *
 * At rest no serve arc is drawn (owner ruling; the S0 drawing of L7.1 is null). An arc is drawn only
 * for the hovered or focused element: a tool's serve edges, a need's serving tools, a cluster's
 * member tools (src/assets/l7-serve-arcs/arcs.ts).
 *
 * `[designed: 38]` (the frame shows no serve arc; the owner reviews these on the stage capture):
 * - The form: a 1 px vector line (look.lines) in `need.wire`, the colour of the needs an arc serves,
 *   rising lower over the disc than the focus beams so the two never lie on one another when a tool
 *   is focused. One colour group: one line object (two calls).
 * - The motion: an arc draws out from its tool over about 0.45 s when it appears (the beams' rate);
 *   no flow and no pulse. Under reduced motion it is drawn at once.
 * - Light theme, low tier, both viewports: the same lines (the scene is identical in both themes; D6).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l7-serve-arcs',
  code: 'L7.1',
  family: 'M06',
  colours: {
    /** D6 need.wire: a serve arc ends at a need. */
    arc: 'needWire',
  },
  params: {
    /** D4 range (±0.25 px): the line floor is 1 device px (D3). */
    widthPx: p(1, 0.75, 1.25),
    alpha: p(0.7, 0.6, 0.8),
    /** D4: halo alphas 0 to 0.18. */
    haloAlpha: p(0.08, 0, 0.18),
    /** How high an arc rises over its chord's midpoint: base + gain × chord length, world units. Lower than the beams' (0.12 + 0.22 d). */
    rise: { base: p(0.06, 0.03, 0.1), gain: p(0.12, 0.06, 0.18) },
    /** Segments an arc is drawn in. */
    segments: g(14),
    /** Per second: an arc draws out in about 0.45 s, as the beams (v1 GROW_RATE). */
    growRate: g(2.2),
    /** The kit ink's vector-line settings (the S0 values). */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
    /** Draw order: under the focus beams (L7.2, 3 and 4). */
    renderOrder: g(2),
  },
  fixed: {
    kit: 'look.lines',
    atRest: 'nothing drawn',
    depthWrite: false,
    bloom: false,
  },
  notes: [
    'At rest the line object is hidden: no draw call (coherence: "any relation line at rest" is absent).',
    '[designed: 38] Drawn for the hover and for the focus alike; a hover and a focus together draw both sets, each arc once.',
    '[designed: 38] No purple: the v1 serveArc violet is no longer read.',
  ],
});
