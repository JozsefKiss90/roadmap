/**
 * The free note's form (L5.5), with no scene objects, so Node tests it. `[designed: 37]`: a flat wire
 * square tile with one folded corner (a dog-ear), lying on the disc at the note's place, squared to
 * the radius through it, the fold on its outer corner. The bob is as it was.
 */
import { SPREAD_MAX } from '../../layout/index.ts';
import { valueOf, type Param } from '../../look/param.ts';

/** Highest bob above a note's resting height, in world units (never past the spread bound). */
export const BOB = 0.03;
/** Seconds for one bob. */
export const BOB_PERIOD = 3.2;

type P3 = readonly [number, number, number];
export type Segment = readonly [P3, P3];

/** How high a note bobs above its place at phase k in [0, 1]: within [0, SPREAD_MAX − spread], so the bound holds. */
export function bobHeight(spread: number, k: number): number {
  const room = Math.max(0, Math.min(BOB, SPREAD_MAX - spread));
  return room * (0.5 - 0.5 * Math.cos(2 * Math.PI * k));
}

/**
 * The tile's seven segments at `at` (world units), `half` its half-size and `fold` the dog-ear's leg
 * as a share of the side: the outline (a square with its outer corner cut), then the fold's two edges
 * (the corner turned over onto the tile). Squared to the radius: one axis points away from the centre.
 */
export function noteTileSegments(at: readonly number[], half: number, fold: number): Segment[] {
  const [x, y, z] = [at[0]!, at[1]!, at[2]!];
  const l = Math.hypot(x, z);
  const R = l > 1e-9 ? [x / l, z / l] : [1, 0];
  const T = [-R[1]!, R[0]!];
  const w = (t: number, r: number): P3 => [x + t * T[0]! + r * R[0]!, y, z + t * T[1]! + r * R[1]!];
  const h = half, f = 2 * half * fold;
  const a = w(-h, -h), b = w(h, -h), c = w(h, h - f), d = w(h - f, h), e = w(-h, h), inner = w(h - f, h - f);
  return [[a, b], [b, c], [c, d], [d, e], [e, a], [c, inner], [inner, d]];
}

/** The look parameters `noteStyle` reads (src/look/assets/l5-free-note.ts). */
export interface NoteStyleParams { widthPx: Param; alpha: Param; foldAlpha: Param; haloAlpha: Param; onAlpha: Param; onHaloAlpha: Param; recede: Param; dim: Param }

/** What one note is drawn with. */
export interface NoteStyle { widthPx: number; alpha: number; foldAlpha: number; haloAlpha: number }

/** `on` (hover, focus, legend-lit) lifts the wire; the legend `level` (1 receded, 2 dimmed) scales every alpha down. */
export function noteStyle(on: boolean, level: 0 | 1 | 2, P: NoteStyleParams): NoteStyle {
  const share = level === 2 ? valueOf(P.dim) : level === 1 ? valueOf(P.recede) : 1;
  const alpha = on ? valueOf(P.onAlpha) : valueOf(P.alpha);
  const foldAlpha = on ? valueOf(P.onAlpha) : valueOf(P.foldAlpha);
  const haloAlpha = on ? valueOf(P.onHaloAlpha) : valueOf(P.haloAlpha);
  return { widthPx: valueOf(P.widthPx), alpha: alpha * share, foldAlpha: foldAlpha * share, haloAlpha: haloAlpha * share };
}
