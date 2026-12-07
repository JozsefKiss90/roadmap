/**
 * L3.1 authority rings (spec revision 3, D9): where the flat tiles of the three bands go. Pure, no
 * three.js; the S0 drawing's placement (`rings` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), as data. Its
 * numbers are the look file's (src/look/assets/l3-authority-rings.ts).
 */
import { RADII } from '../../layout/index.ts';
import own from '../../look/assets/l3-authority-rings.ts';
import { valueOf } from '../../look/param.ts';

const P = own.params;
/** The row and arc pitch, world units (D9: 0.066). */
export const PITCH = valueOf(P.pitch);
/** A strength-1 tile's edge, world units (D9: 0.05). */
export const TILE = valueOf(P.tile);

/** D9's table, inner ring outward: tile rows and strength. */
const BANDS = [P.band160, P.band280, P.band360] as const;

export interface RingTile {
  /** The guide ring the tile's band follows, layout units: 160, 280 or 360. */
  ring: number;
  /** Its row's radius, world units. */
  r: number;
  /** Its angle, radians. */
  a: number;
  /** Its edge, world units: TILE × (0.7 + 0.3 × strength). */
  size: number;
  /** The middle row (authority.core); the edge rows are authority.edge. */
  core: boolean;
}

/** Each band row's radius (world units) and its tiles' edge, inner ring outward: where a spoke crosses a band. */
export function bandRows(): { ring: number; r: number; size: number }[] {
  return RADII.guideRings.flatMap((ring, i) => {
    const band = BANDS[i]!, rows = band.rows.value, size = TILE * (0.7 + 0.3 * valueOf(band.strength));
    return Array.from({ length: rows }, (_, row) => ({ ring, r: ring * 0.01 + (row - (rows - 1) / 2) * PITCH, size }));
  });
}

/** Every tile of the three bands, less those a spoke at one of `boundaries` (radians) passes through. */
export function ringTiles(boundaries: readonly number[]): RingTile[] {
  const out: RingTile[] = [];
  RADII.guideRings.forEach((ring, i) => {
    const band = BANDS[i]!, rows = band.rows.value, strength = valueOf(band.strength);
    const size = TILE * (0.7 + 0.3 * strength);
    for (let row = 0; row < rows; row += 1) {
      const r = ring * 0.01 + (row - (rows - 1) / 2) * PITCH;
      const count = Math.floor((Math.PI * 2 * r) / PITCH), step = (Math.PI * 2) / count;
      for (let k = 0; k < count; k += 1) {
        const a = (k + 0.5) * step;
        // the spokes pass through: no tile within 0.9 pitch of a boundary, along the row
        if (boundaries.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * r < PITCH * 0.9)) continue;
        out.push({ ring, r, a, size, core: row === Math.floor(rows / 2) });
      }
    }
  });
  return out;
}
