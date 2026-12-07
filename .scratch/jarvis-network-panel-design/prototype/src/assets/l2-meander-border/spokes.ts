/**
 * L2.2 spokes (spec revision 3, D9): where the flat tiles of each wedge boundary go. Pure, no
 * three.js; the S0 drawing's placement (`tileSpokes` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), as data.
 *
 * v5 (the owner's request of 2026-12-07: "Extend the spokes into the gaps in the dial arcs and closer to
 * the centre sphere. Place the glowing blocks on the spokes between the gaps on the authority rings"):
 *   - the run starts just outside the L3.4 sphere (r 62, inside the reserved centre's edge at 70) and
 *     ends with a tile in the dial's gap at the boundary (r 462, the L2.3 dial's radius);
 *   - the hot (glowing) tiles stand where the spoke crosses the authority bands, one in each band row,
 *     each the band's tile size, so the bands read closed and every tier enclosed; the every-fifth
 *     cadence of v4 is gone;
 *   - the plain tiles keep their 13-unit step and stand clear of those.
 */
import { CENTRE_RADIUS } from '../../layout/index.ts';
import { bandRows } from '../l3-authority-rings/tiles.ts';

/** The run's ends and step, layout units: from just outside the centre sphere to the dial's gap. */
export const SPOKE_FROM = CENTRE_RADIUS - 8;
/** The L2.3 dial's radius (its blocks sit on it): the run's last tile fills the dial's gap at the boundary. */
export const DIAL_RADIUS = 462;
export const SPOKE_TO = DIAL_RADIUS;
export const SPOKE_STEP = 13;
/** A plain tile stands at least this share of a step clear of a band tile. */
const CLEAR = 0.6;

export interface SpokeTile {
  /** The boundary's angle, radians. */
  a: number;
  /** The tile's radius, layout units. */
  r: number;
  /** A band-crossing tile: hot (glowing), in the band row's tile size. */
  hot: boolean;
  /** The tile's edge, world units, where it is not the look's plain size: a band row's tile size. */
  size?: number;
}

/** One boundary's run, inner to outer: plain tiles every step, the band-crossing tiles, the dial-gap tile. */
function run(a: number): SpokeTile[] {
  const bands = bandRows().map((row) => ({ a, r: row.r * 100, hot: true, size: row.size }));
  const plain: SpokeTile[] = [];
  for (let r = SPOKE_FROM; r <= SPOKE_TO - SPOKE_STEP * CLEAR; r += SPOKE_STEP) {
    if (!bands.some((b) => Math.abs(b.r - r) < SPOKE_STEP * CLEAR)) plain.push({ a, r, hot: false });
  }
  plain.push({ a, r: SPOKE_TO, hot: false });
  return [...plain, ...bands].sort((x, y) => x.r - y.r);
}

/** The tiles of each boundary angle in `boundaries`, inner to outer, boundary by boundary. */
export function spokeTiles(boundaries: readonly number[]): SpokeTile[] {
  return boundaries.flatMap(run);
}
