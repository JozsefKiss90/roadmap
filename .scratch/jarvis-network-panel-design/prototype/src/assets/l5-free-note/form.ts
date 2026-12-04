/**
 * The free note's form (L5.5), with no scene objects, so Node tests it: a small papyrus scroll. A
 * sheet folded once down its middle (its ridge towards the viewer) between two hexagonal rollers that
 * stand taller than the sheet. Seen face-on it is wide and low with raised ends, which neither the
 * tall diamond of a star nor the looped ankh of a need is.
 */
import { prism, type Facet, type P3 } from '../l5-need-glyph/facets.ts';
import { SPREAD_MAX } from '../../layout/index.ts';

/** World size of one scroll unit: the scroll is about 1.9 units wide and 0.86 tall. */
export const NOTE_SIZE = 0.036;
/** The sheet's half-width and half-height, how far its fold stands out, and its thickness. */
export const SHEET = { hw: 0.76, hh: 0.3, fold: 0.13, thick: 0.05 } as const;
/** The rollers: their x, radius and half-height. */
export const ROLLER = { x: 0.84, radius: 0.1, hh: 0.43 } as const;
/** Highest bob above a note's resting height, in world units (never past the spread bound). */
export const BOB = 0.03;
/** Seconds for one bob. */
export const BOB_PERIOD = 3.2;

/** How high a note bobs above its place at phase k in [0, 1]: within [0, SPREAD_MAX − spread], so the bound holds. */
export function bobHeight(spread: number, k: number): number {
  const room = Math.max(0, Math.min(BOB, SPREAD_MAX - spread));
  return room * (0.5 - 0.5 * Math.cos(2 * Math.PI * k));
}

/** The scroll's facets: part 0 the papyrus sheet, part 1 the rollers. */
export function scrollFacets(): Facet[] {
  const { hw, hh, fold, thick } = SHEET;
  const facets: Facet[] = [];
  // the folded sheet: two thin panels meeting at the ridge (x = 0), each a box-like prism along y
  for (const side of [-1, 1]) {
    const x = side * hw;
    const section: P3[] = [[0, 0, fold], [x, 0, 0], [x, 0, -thick], [0, 0, fold - thick]];
    facets.push(...prism(section.map(([px, , pz]) => [px, -hh, pz] as P3), section.map(([px, , pz]) => [px, hh, pz] as P3)));
  }
  // two rollers, hexagonal, standing at the sheet's ends
  for (const side of [-1, 1]) {
    const hex = (y: number): P3[] => Array.from({ length: 6 }, (_, i) => {
      const t = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return [side * ROLLER.x + ROLLER.radius * Math.cos(t), y, -thick / 2 + ROLLER.radius * Math.sin(t)];
    });
    facets.push(...prism(hex(-ROLLER.hh), hex(ROLLER.hh), 1));
  }
  return facets;
}
