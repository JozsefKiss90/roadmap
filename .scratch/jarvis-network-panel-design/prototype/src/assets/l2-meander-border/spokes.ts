/**
 * L2.2 spokes (spec revision 3, D9): where the flat tiles of each wedge boundary go. Pure, no
 * three.js; the S0 drawing's placement (`tileSpokes` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), as data.
 */
import { CENTRE_RADIUS, RADII } from '../../layout/index.ts';

/** The run's ends and step, layout units: from just outside the centre to just inside the plate's rim. */
export const SPOKE_FROM = CENTRE_RADIUS + 14;
export const SPOKE_TO = RADII.plateOuter - 8;
export const SPOKE_STEP = 13;
/** Every this many tiles, from the first, one is hot. */
export const HOT_EVERY = 5;

export interface SpokeTile {
  /** The boundary's angle, radians. */
  a: number;
  /** The tile's radius, layout units. */
  r: number;
  hot: boolean;
}

/** The tiles of each boundary angle in `boundaries`, inner to outer, boundary by boundary. */
export function spokeTiles(boundaries: readonly number[]): SpokeTile[] {
  const out: SpokeTile[] = [];
  const count = Math.floor((SPOKE_TO - SPOKE_FROM) / SPOKE_STEP + 1e-9) + 1;
  for (const a of boundaries) {
    for (let k = 0; k < count; k += 1) out.push({ a, r: SPOKE_FROM + k * SPOKE_STEP, hot: k % HOT_EVERY === 0 });
  }
  return out;
}
