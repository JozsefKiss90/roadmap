/**
 * L4.2 constellation-arc v2 (ticket 35, spec revision 3 D4, D6): the bracket arcs round each
 * cluster's band, as data. The factory (src/assets/l4-constellation-arc/factory.ts) draws with these
 * and hard-codes none of them. The bands themselves are v1's (bandSectors), unchanged (D1).
 *
 * [S0] values are the direction frame's (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40, `brackets`), with D4's ranges
 * (±0.25 px, ±0.1 alpha). The focused band, which the frame does not show, is `[designed: 35]`.
 *
 * v3 (the owner's recolour, 2026-12-07): the brackets were tile.hot, the dotted spokes' cyan, close to
 * the catalogued tool cubes; they are now bracket.amber, a warm amber kin to tier.amber, apart from
 * both the violet structure and the green tools. Every number is as before.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l4-constellation-arc',
  code: 'L4.2',
  family: 'M03',
  colours: { bracket: 'bracketAmber' },
  params: {
    /** [S0] D6: the bracket colour (bracket.amber since the recolour) at 0.8 emission. */
    emission: p(0.8),
    /** [S0] D4: the band's inner and outer arcs, and the end ticks at both ends of each. */
    arc: { widthPx: p(1, 0.75, 1.25), alpha: p(0.26, 0.16, 0.36) },
    tick: { widthPx: p(1, 0.75, 1.25), alpha: p(0.42, 0.32, 0.52), length: p(8) },
    /** [S0] The brackets' height above the plane, world units. */
    y: p(0.003),
    /**
     * [designed: 35] A focused cluster (or one of its stars or needs) brightens its band's brackets,
     * as v1 brightened the band: arcs and ticks at these alphas.
     */
    focused: { arcAlpha: p(0.6, 0.4, 0.8), tickAlpha: p(0.85, 0.6, 1) },
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
  },
  fixed: {
    blending: 'normal',
    bloom: 'never (D5: structure)',
  },
  notes: ['v2 replaces v1\'s faint filled band (constellationTint) with the frame\'s bracket arcs; the band geometry (bandSectors) is unchanged.'],
});
