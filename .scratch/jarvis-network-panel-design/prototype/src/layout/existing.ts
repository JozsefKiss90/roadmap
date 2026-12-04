// The existing tier, wedge and cluster layout, ported unchanged from the Jarvis prototype
// (app.js layout() and ensureGalaxy(), galaxy.js polar() and nodeY()).
//
// Conventions: an angle `a` is in radians, 0 at world -z ("north" seen from above), growing
// clockwise seen from above (towards +x). A radius `r` is in layout units (the disc is 0..470).
// World units are layout units times S; y is up and the stone's top face is y = 0.

export interface MockData {
  tiers: { id: string; label: string }[];
  clusters: { id: string; tier: string; label?: string }[];
  tools: { id: string; tier: string; cluster: string }[];
  needs: { id: string; cluster: string }[];
  metrics: Record<string, [number, number, boolean]>;
}
export interface Wedge { id: string; a0: number; a1: number; notes?: true }
export interface Arc { id: string; a0: number; a1: number }
export interface Layout {
  /** id → [angle, radius] for every cluster, tool and need */
  pos: Record<string, [number, number]>;
  /** one per tier, ascending T0..T7, then the notes wedge */
  wedges: Wedge[];
  /** one per cluster: the constellation's angular arc inside its tier wedge */
  arcs: Arc[];
}
export type NodeKind = 'tool' | 'need' | 'cluster';
export interface GalaxyNode { id: string; kind: NodeKind; a: number; r: number }
export type Vec3 = [number, number, number];
/** tool: 0 catalogued, 1 implemented, 2 retired; need and cluster: 0 hollow, 1 filled */
export type NodeStatus = 0 | 1 | 2;

/** Layout units to world units. */
export const S = 0.01;
/** World height of an implemented ("raised") star. */
export const LIFT = 0.26;
/** World height of a need. */
export const NEED_Y = 0.1;
/** World height of a catalogued or retired star, just above the stone. */
export const STAR_Y = 0.012;
/** World height of the old cluster point marks at the rim. */
export const CLUSTER_Y = 0.01;

/** Fixed radii of the drawing, in layout units: the existing ones, then the new sigil ring. */
export const RADII = {
  sigilRing: 462,                        // new: the bezel ring of numerals and zodiac signs
  plateInner: 70, plateOuter: 440,       // tier plates (annulus)
  cellInner: 400, cellOuter: 426,        // recessed cluster cells at the rim
  clusterMark: 432,                      // the old cluster point marks
  guideRings: [160, 280, 360] as const,  // the three authority rings
  halos: [492, 540] as const,            // the two dotted orbits
  tierLabel: 482, notesLabel: 545,       // HTML label anchors
  tierAnchor: 260,                       // where a tier's arcs and flights aim
} as const;

/** The prototype's FNV-1a string hash, mapped to [0, 1). */
export function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** World position of a polar layout point: x = r·S·sin a, z = −r·S·cos a. */
export function polar(a: number, r: number, y = 0): Vec3 {
  return [r * S * Math.sin(a), y, -r * S * Math.cos(a)];
}

const degree = (data: MockData, id: string): number => (data.metrics[id] ?? [0, 0, false])[0];

/** A tool's authority in [0, 1]: its degree over the highest tool degree (what sets its radius). */
export function authority(data: MockData, id: string): number {
  const max = Math.max(...data.tools.map((t) => degree(data, t.id)));
  return max ? degree(data, id) / max : 0;
}

/** The existing tier wedges, cluster arcs and node angles and radii, exactly as app.js layout(). */
export function galaxyLayout(data: MockData): Layout {
  const pos: Record<string, [number, number]> = {};
  const wedges: Wedge[] = [];
  const arcs: Arc[] = [];
  const tiersAsc = [...data.tiers].sort((a, b) => a.id.localeCompare(b.id));
  const maxToolDeg = Math.max(...data.tools.map((t) => degree(data, t.id)));
  const toolsByCluster: Record<string, MockData['tools']> = {};
  data.tools.forEach((t) => (toolsByCluster[t.cluster] ||= []).push(t));
  const notesWedge = 0.2, gap = 0.012, total = 2 * Math.PI - notesWedge - gap * 9;
  const weight = (t: { id: string }) => data.tools.filter((x) => x.tier === t.id).length + 25;
  const wsum = tiersAsc.reduce((s, t) => s + weight(t), 0);
  let a = 0;
  for (const t of tiersAsc) {
    const span = total * weight(t) / wsum, a0 = a, a1 = a + span;
    wedges.push({ id: t.id, a0, a1 });
    const cl = data.clusters.filter((c) => c.tier === t.id);
    const cw = (c: { id: string }) => (toolsByCluster[c.id] || []).length + 3;
    const csum = cl.reduce((s, c) => s + cw(c), 0);
    let b = a0;
    for (const c of cl) {
      const cs = span * cw(c) / csum, b0 = b, b1 = b + cs;
      arcs.push({ id: c.id, a0: b0, a1: b1 });
      pos[c.id] = [(b0 + b1) / 2, RADII.clusterMark];
      const ts = (toolsByCluster[c.id] || []).sort((x, y) => degree(data, y.id) - degree(data, x.id));
      ts.forEach((tl, i) => {
        const d = degree(data, tl.id), ang = b0 + (i + 0.5) / ts.length * (b1 - b0);
        pos[tl.id] = [ang, d ? 360 - 250 * Math.sqrt(d / maxToolDeg) - 20 * hash(tl.id) : 345 + 40 * hash(tl.id)];
      });
      b = b1;
    }
    a = a1 + gap;
  }
  wedges.push({ id: 'notes', a0: a, a1: a + notesWedge, notes: true });
  const maxNeed = Math.max(...data.needs.map((n) => degree(data, n.id)));
  data.needs.forEach((n) => {
    const c = arcs.find((x) => x.id === n.cluster);
    const ang = c ? c.a0 + (c.a1 - c.a0) * (0.3 + 0.4 * hash(n.id)) : 0;
    pos[n.id] = [ang, 210 - 120 * (degree(data, n.id) / maxNeed)];
  });
  return { pos, wedges, arcs };
}

/** The node list the galaxy draws: tools, then needs, then placed clusters (app.js ensureGalaxy). */
export function galaxyNodes(data: MockData, layout: Layout): GalaxyNode[] {
  const { pos } = layout;
  return [
    ...data.tools.map((t) => ({ id: t.id, kind: 'tool' as const, a: pos[t.id]![0], r: pos[t.id]![1] })),
    ...data.needs.map((n) => ({ id: n.id, kind: 'need' as const, a: pos[n.id]![0], r: pos[n.id]![1] })),
    ...data.clusters.filter((c) => pos[c.id]).map((c) => ({ id: c.id, kind: 'cluster' as const, a: pos[c.id]![0], r: pos[c.id]![1] })),
  ];
}

/** A node's resting world height (galaxy.js nodeY): needs at NEED_Y, implemented stars at LIFT. */
export function baseY(kind: NodeKind, status: NodeStatus): number {
  if (kind === 'need') return NEED_Y;
  if (kind === 'cluster') return CLUSTER_Y;
  return status === 1 ? LIFT : STAR_Y;
}

/** A node's world position in the existing prototype, before any y-spread. */
export function nodeWorld(n: GalaxyNode, status: NodeStatus): Vec3 {
  return polar(n.a, n.r, baseY(n.kind, status));
}
