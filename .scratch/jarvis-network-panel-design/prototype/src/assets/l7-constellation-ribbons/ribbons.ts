/**
 * L7.3's pure seam: the cross-reference ribbons between constellations. A ribbon joins two clusters
 * and counts every edge with one end in each (any kind), as the original's cluster × cluster matrix
 * counts them (app.js matrix(), clusterOf). Each ribbon runs between its two constellations' centres
 * on the disc (the middle of each cluster's arc and radial band). No three.js.
 */
import { constellations, polar, RADII, type Layout, type MockData, type Vec3 } from '../../layout/index.ts';

export interface RibbonData extends MockData {
  edges: { s: string; t: string; k: string }[];
}

export interface Ribbon {
  /** The two clusters, in id order. */
  a: string;
  b: string;
  /** Edges with one end in each. */
  count: number;
  /** The ribbon's ends on the disc: each constellation's centre, on y = 0. */
  from: Vec3;
  to: Vec3;
  /** What the ribbon relates to: its two clusters, their tiers, and every end of its edges. */
  related: string[];
}

/** The original's clusterOf: a tool's or need's cluster, a cluster itself, else null. */
export function clusterOfIn(data: RibbonData): (id: string) => string | null {
  const of = new Map<string, string>();
  data.clusters.forEach((c) => of.set(c.id, c.id));
  data.needs.forEach((n) => of.set(n.id, n.cluster));
  data.tools.forEach((t) => of.set(t.id, t.cluster));
  return (id) => of.get(id) ?? null;
}

/** Every pair of clusters with at least one cross-reference, most referenced first (then by key). */
export function constellationRibbons(data: RibbonData, layout: Layout): Ribbon[] {
  const clusterOf = clusterOfIn(data);
  const tierOf = new Map(data.clusters.map((c) => [c.id, c.tier]));
  const cons = constellations(data, layout);
  const arcOf = new Map(layout.arcs.map((a) => [a.id, a]));
  const centre = (id: string): Vec3 => {
    const c = cons[id], arc = arcOf.get(id)!;
    const a = (arc.a0 + arc.a1) / 2;
    const r = c && Number.isFinite(c.r0) && Number.isFinite(c.r1) ? (c.r0 + c.r1) / 2 : RADII.cellInner - 20;
    return polar(a, r, 0);
  };
  const byKey = new Map<string, { a: string; b: string; count: number; ends: Set<string> }>();
  for (const e of data.edges) {
    const ca = clusterOf(e.s), cb = clusterOf(e.t);
    if (!ca || !cb || ca === cb || !arcOf.has(ca) || !arcOf.has(cb)) continue;
    const [a, b] = ca < cb ? [ca, cb] : [cb, ca];
    const key = `${a}|${b}`;
    const hit = byKey.get(key) ?? { a, b, count: 0, ends: new Set<string>() };
    hit.count += 1;
    hit.ends.add(e.s).add(e.t);
    byKey.set(key, hit);
  }
  return [...byKey.values()]
    .sort((x, y) => y.count - x.count || `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`))
    .map(({ a, b, count, ends }) => ({
      a, b, count, from: centre(a), to: centre(b),
      related: [...new Set([a, b, tierOf.get(a)!, tierOf.get(b)!, ...ends])].filter(Boolean),
    }));
}

/** Whether a ribbon relates to a focus: one of its clusters or their tiers, or an end of one of its edges. */
export function relatesTo(ribbon: Pick<Ribbon, 'related'>, focus: string | null | undefined): boolean {
  return !!focus && ribbon.related.includes(focus);
}

/** A ribbon's full width (world units) by its reference count: thin at one, widest at the most. */
export function ribbonWidth(count: number, max: number): number {
  return 0.02 + 0.08 * Math.sqrt(count / Math.max(max, 1));
}
