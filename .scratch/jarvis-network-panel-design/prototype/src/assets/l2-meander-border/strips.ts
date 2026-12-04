/**
 * Where the meander strips lie: one along each radial edge of every wedge (the notes wedge too),
 * just inside it, flat on y = 0. Pure maths, no three.js.
 *
 * A strip runs along the edge from near the plate's inner radius to its outer one, `width` wide,
 * offset into its wedge. Its far corners stay inside the plate's outer radius, and in a narrow
 * wedge it starts farther out, so the wedge's two strips never cross.
 */
import { polar, RADII, S, type Vec3, type Wedge } from '../../layout/index.ts';

/** The meander raster's period: 5 units long for a 7-unit-tall strip. */
export const MEANDER_ASPECT = 5 / 7;

export interface Strip {
  wedge: string;
  /** Which edge: the wedge's start angle (a0) or its end (a1). */
  edge: 'a0' | 'a1';
  /** p0 edge-inner, p1 edge-outer, p2 inside-outer, p3 inside-inner; world units, y = 0. */
  corners: [Vec3, Vec3, Vec3, Vec3];
  /** Whole key periods along the strip (the texture's u runs 0..periods). */
  periods: number;
}

export function meanderStrips(wedges: readonly Wedge[], width: number): Strip[] {
  const r0 = RADII.plateInner * S, r1 = RADII.plateOuter * S;
  const out: Strip[] = [];
  for (const w of wedges) {
    const span = w.a1 - w.a0;
    const start = Math.max(r0 + 0.04, (2.4 * width) / span);
    const end = Math.sqrt(r1 * r1 - width * width) - 0.005;
    for (const edge of ['a0', 'a1'] as const) {
      const a = w[edge], inward = edge === 'a0' ? 1 : -1;
      // the tangent toward the wedge's inside, in world (x, z)
      const tx = Math.cos(a) * inward * width, tz = Math.sin(a) * inward * width;
      const at = (r: number): Vec3 => polar(a, r / S, 0);
      const p0 = at(start), p1 = at(end);
      const p2: Vec3 = [p1[0] + tx, 0, p1[2] + tz], p3: Vec3 = [p0[0] + tx, 0, p0[2] + tz];
      out.push({ wedge: w.id, edge, corners: [p0, p1, p2, p3], periods: Math.max(1, Math.round((end - start) / (width * MEANDER_ASPECT))) });
    }
  }
  return out;
}
