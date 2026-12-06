/**
 * The kit's pixel circle (spec revision 3, D3; promoted from the S0 drawings by ticket 32): the
 * outline of a disc rasterised on a square grid, a stepped, pixel-art circle. It is the boundary
 * edges of the grid cells whose centres lie inside the radius, so it is closed and symmetric about
 * both axes. `pixelCircleEdges` is the pure maths (Node tests it); `pixelCircle` writes it into an ink.
 */
import type { Ink } from './ink.ts';

/** One edge of the outline: start and end, world units, at height y. */
export type PixelEdge = [[number, number, number], [number, number, number]];

/** The boundary edges of the cells of size `cell` whose centres lie within `radius` of the origin, at height y. */
export function pixelCircleEdges(radius: number, cell: number, y = 0): PixelEdge[] {
  const n = Math.ceil(radius / cell) + 1;
  const inside = (i: number, j: number) => Math.hypot((i + 0.5) * cell, (j + 0.5) * cell) <= radius;
  const out: PixelEdge[] = [];
  for (let i = -n; i < n; i += 1) for (let j = -n; j < n; j += 1) {
    if (!inside(i, j)) continue;
    const x0 = i * cell, x1 = x0 + cell, z0 = j * cell, z1 = z0 + cell;
    if (!inside(i + 1, j)) out.push([[x1, y, z0], [x1, y, z1]]);
    if (!inside(i - 1, j)) out.push([[x0, y, z0], [x0, y, z1]]);
    if (!inside(i, j + 1)) out.push([[x0, y, z1], [x1, y, z1]]);
    if (!inside(i, j - 1)) out.push([[x0, y, z0], [x1, y, z0]]);
  }
  return out;
}

/** The stepped outline of a disc into an ink. */
export function pixelCircle(ink: Ink, radius: number, cell: number, y: number, widthPx: number, alpha: number) {
  for (const [a, b] of pixelCircleEdges(radius, cell, y)) ink.seg(a, b, widthPx, alpha);
}
