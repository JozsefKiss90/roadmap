/**
 * L4.2's pure seam: each cluster's band, an annular sector in layout units. It spans the cluster's
 * angular arc (galaxyLayout) less a small gap, and its radial band of stars and needs (constellations)
 * padded a little, kept clear of the reserved centre and of the cartouche ring at the rim.
 */
import { CENTRE_RADIUS, RADII, type Arc, type Constellation } from '../../layout/index.ts';
import { rng } from '../../look/rng.ts';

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

/**
 * The owner's second recolour (2026-12-07): which bands draw no brackets. Of n bands in angular order,
 * n - round(n × keep) are dropped, one every n / drops bands by index (so the drops are spread round
 * the disc, never bunched in one wedge), from a phase the seed fixes. Sorted indices.
 */
export function bracketDrops(n: number, keep: number, seed: number): number[] {
  const drops = n - Math.round(n * keep);
  if (n <= 0 || drops <= 0) return [];
  const phase = rng(`l4-constellation-arc:drop:${seed}`)();
  return Array.from({ length: drops }, (_, j) => Math.floor(((j + phase) * n) / drops)).sort((a, b) => a - b);
}
