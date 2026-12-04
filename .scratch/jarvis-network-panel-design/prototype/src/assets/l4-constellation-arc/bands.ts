/**
 * L4.2's pure seam: each cluster's band, an annular sector in layout units. It spans the cluster's
 * angular arc (galaxyLayout) less a small gap, and its radial band of stars and needs (constellations)
 * padded a little, kept clear of the reserved centre and of the cartouche ring at the rim.
 */
import { CENTRE_RADIUS, RADII, type Arc, type Constellation } from '../../layout/index.ts';

export interface Band { id: string; a0: number; a1: number; r0: number; r1: number }

/** Radial padding round a cluster's stars, in layout units. */
export const BAND_PAD = 6;
/** Clearance kept from the reserved centre and from the cartouches' inner edge, in layout units. */
export const BAND_CLEAR = 6;
/** Angular gap at each end of a band (radians), at most a tenth of its arc. */
export const BAND_GAP = 0.006;

export function bandSectors(arcs: readonly Arc[], cons: Readonly<Record<string, Constellation>>): Band[] {
  const inner = CENTRE_RADIUS + BAND_CLEAR, outer = RADII.cellInner - BAND_CLEAR;
  return arcs.flatMap((arc) => {
    const c = cons[arc.id];
    if (!c) return [];
    const gap = Math.min(BAND_GAP, (arc.a1 - arc.a0) * 0.1);
    const r0 = Math.max(c.r0 - BAND_PAD, inner), r1 = Math.min(c.r1 + BAND_PAD, outer);
    return r1 > r0 ? [{ id: arc.id, a0: arc.a0 + gap, a1: arc.a1 - gap, r0, r1 }] : [];
  });
}
