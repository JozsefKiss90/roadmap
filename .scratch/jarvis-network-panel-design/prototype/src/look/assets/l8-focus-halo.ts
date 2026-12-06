/**
 * L8.2 focus-halo, v2 (spec revision 3, D11; ticket 38): its tunable numbers, as data.
 *
 * Today's triggers and timing [G]: it rings the focused star, need, note or cluster cartouche (a tier
 * focus has none), follows the focus every frame while the camera flies, and turns slowly about it
 * (0.18 rad/s, about 35 s a turn); under reduced motion it does not turn.
 *
 * `[designed: 38]` the new form (D11: a pixel-stepped ring): the kit's pixel circle (the stepped
 * outline of a disc on a square grid) with four short ticks across it at k·90°, a 1.25 px vector line
 * in `tile.hot` (the one-hop beams' colour, so the focus and its links read as one), with a faint halo.
 * Drawn over the scene (no depth test), as v1.
 */
import { defineAssetLook, MATERIALS } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l8-focus-halo',
  code: 'L8.2',
  family: 'M08',
  colours: {
    /** D6 tile.hot. */
    ring: 'tileHot',
  },
  params: {
    /** The ring's radius, world units, by kind [G: v1's]. */
    radius: { tool: g(0.17), need: g(0.18), note: g(0.17), cluster: g(0.27) },
    /**
     * [designed: 38] the stepped circle's radius, as a share of the kind's radius. Its steps reach a cell's
     * diagonal past it, so with the cell it stays within 1.1 of the radius: a focused need at the inner
     * edge (N23 at r 0.90, radius 0.18) keeps its whole halo outside the reserved centre (r 0.70).
     */
    ring: p(0.9, 0.8, 0.92),
    /** [designed: 38] the pixel grid's cell, as a share of the radius: about five steps a quadrant. */
    cell: p(0.2, 0.14, 0.2),
    /** [designed: 38] the ticks across the ring: from and to, as shares of the radius (at most 1.1, as above). */
    tickFrom: p(0.95, 0.9, 1),
    tickTo: p(1.1, 1.02, 1.1),
    /** [designed: 38] how many ticks, evenly round the ring from 0° (four: at k·90°). */
    ticks: g(4),
    widthPx: p(1.25, 1, 1.5),
    alpha: p(0.95, 0.85, 1),
    /** D4: halo alphas 0 to 0.18. */
    haloAlpha: p(0.16, 0.08, 0.18),
    /** The slow turn [G]: radians a second. */
    turn: g(0.18),
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
    /** Draw order, over the scene, under the hover reticle: M08's halo order (materials.ts), its one source. */
    renderOrder: g(MATERIALS.M08.renderOrder.values.halo),
  },
  fixed: {
    kit: 'pixel circle, look.lines',
    depthTest: false,
    bloom: false,
  },
  notes: [
    '[designed: 38] One line object (two calls: cores and halo), as one colour group.',
    '[designed: 38] Light theme, low tier: the same line (the scene is identical in both themes; D6).',
  ],
});
