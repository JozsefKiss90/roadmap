/**
 * The need's rule and form (L5.2), with no scene objects, so Node tests them.
 *
 * - **Served:** a need is served exactly when an implemented tool serves it: an edge of kind
 *   `serves` from a tool whose status is implemented to the need. `servedNeeds` derives it from the
 *   data; the meta prototype's scene state (context.ts sceneNodes) encodes the same rule as a need's
 *   status 1, and a Node test holds the two equal on the mock dataset.
 * - **Form (spec revision 3, D10; the frame's `needWires`):** a wire octahedron, its four equator
 *   corners at the half-size and its two apexes at the half-height.
 * - **Served state `[designed: 37]`:** a served need's wire is brighter and has a halo, and it has a
 *   core of three axes through the centre that grows with the fill; an unserved need is the hollow
 *   wire alone. `needStyle` maps the fill, hover/focus and the legend level to the styles drawn.
 */
import { valueOf, type Param } from '../../look/param.ts';

/** Seconds a need takes to fill when it becomes served (it drains twice as fast). */
export const FILL_S = 0.9;

type P3 = readonly [number, number, number];
type At = readonly number[];
export type Segment = readonly [P3, P3];

/** The need ids an implemented tool serves. */
export function servedNeeds(
  data: { needs: readonly { id: string }[]; edges: readonly { s: string; t: string; k: string }[] },
  implemented: (toolId: string) => boolean,
): Set<string> {
  const needs = new Set(data.needs.map((n) => n.id));
  const out = new Set<string>();
  for (const e of data.edges) if (e.k === 'serves' && needs.has(e.t) && implemented(e.s)) out.add(e.t);
  return out;
}

/** The wire octahedron's 12 edges at `at`: the equator ring, and each ring corner to both apexes (as the S0 drawing). */
export function octahedronSegments(at: At, half: number, halfHeight: number): Segment[] {
  const [x, y, z] = [at[0]!, at[1]!, at[2]!];
  const top: P3 = [x, y + halfHeight, z], bottom: P3 = [x, y - halfHeight, z];
  const ring: P3[] = [[x + half, y, z], [x, y, z + half], [x - half, y, z], [x, y, z - half]];
  const out: Segment[] = [];
  ring.forEach((p, i) => { out.push([p, ring[(i + 1) % 4]!], [p, top], [p, bottom]); });
  return out;
}

/** The served core: three axes through the centre (vertical, and the equator's two diagonals), `reach` × the octahedron at fill 1. */
export function needCoreSegments(at: At, half: number, halfHeight: number, fill: number, reach: number): Segment[] {
  const [x, y, z] = [at[0]!, at[1]!, at[2]!];
  const k = Math.max(0, Math.min(1, fill)) * reach;
  const h = halfHeight * k, s = half * k;
  return [
    [[x, y - h, z], [x, y + h, z]],
    [[x - s, y, z], [x + s, y, z]],
    [[x, y, z - s], [x, y, z + s]],
  ];
}

/** The look parameters `needStyle` reads (src/look/assets/l5-need-glyph.ts). */
export interface NeedStyleParams {
  widthPx: Param; servedAlpha: Param; servedHaloAlpha: Param; unservedAlpha: Param; coreAlpha: Param;
  onAlpha: Param; onHaloAlpha: Param; recede: Param; dim: Param;
}

/** What one need is drawn with. */
export interface NeedStyle { widthPx: number; alpha: number; haloAlpha: number; coreAlpha: number }

/**
 * The served-state mapping `[designed: 37]`: `fill` 0 (unserved) to 1 (served) blends the wire's
 * alpha and halo between the two and grows the core's alpha; `on` (hover, focus, legend-lit) lifts
 * the wire; the legend `level` (1 receded, 2 dimmed) scales every alpha down.
 */
export function needStyle(fill: number, on: boolean, level: 0 | 1 | 2, P: NeedStyleParams): NeedStyle {
  const f = Math.max(0, Math.min(1, fill));
  const mix = (a: number, b: number) => a + (b - a) * f;
  let alpha = mix(valueOf(P.unservedAlpha), valueOf(P.servedAlpha));
  let haloAlpha = mix(0, valueOf(P.servedHaloAlpha));
  if (on) { alpha = Math.max(alpha, valueOf(P.onAlpha)); haloAlpha = Math.max(haloAlpha, valueOf(P.onHaloAlpha)); }
  const share = level === 2 ? valueOf(P.dim) : level === 1 ? valueOf(P.recede) : 1;
  return { widthPx: valueOf(P.widthPx), alpha: alpha * share, haloAlpha: haloAlpha * share, coreAlpha: (f > 0 ? valueOf(P.coreAlpha) : 0) * share };
}
