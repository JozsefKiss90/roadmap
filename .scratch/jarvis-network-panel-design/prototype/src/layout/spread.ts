// The y-spread for crowded free elements (stars, needs, free notes). Only y changes: an element's
// angle and radius are never touched, so it cannot leave its constellation's arc or radial band.
import { hash, polar, baseY, RADII, type MockData, type Layout, type NodeStatus, type Vec3 } from './existing.ts';

/** Highest y-spread, in world units; below LIFT − STAR_Y so a spread catalogued star stays under a raised one. */
export const SPREAD_MAX = 0.12;
/** Planar neighbourhood radius for crowding, in layout units. */
export const CROWD_RADIUS = 14;
/** Neighbours within CROWD_RADIUS at which crowding is full (1). */
export const CROWD_FULL = 6;
/** Radial band of free notes in the notes wedge, in layout units. */
export const NOTE_BAND = [120, 400] as const;

export interface Planar { id: string; a: number; r: number }
export type FreeKind = 'tool' | 'need' | 'note';
export interface FreeElement extends Planar {
  kind: FreeKind;
  /** the cluster id, or 'notes' for a free note */
  constellation: string;
  /** resting world height: LIFT for raised stars, NEED_Y for needs, STAR_Y otherwise */
  base: number;
  /** the y-spread, in [0, SPREAD_MAX] */
  spread: number;
  /** world position, y = base + spread */
  world: Vec3;
}
export interface Constellation { id: string; a0: number; a1: number; r0: number; r1: number }

/** Each element's local crowding in [0, 1]: planar neighbours within CROWD_RADIUS over CROWD_FULL. */
export function crowding(elements: readonly Planar[]): number[] {
  const xy = elements.map((e) => [e.r * Math.sin(e.a), -e.r * Math.cos(e.a)] as const);
  const r2 = CROWD_RADIUS * CROWD_RADIUS;
  return xy.map(([x, z], i) => {
    let n = 0;
    xy.forEach(([u, w], j) => { if (j !== i && (u - x) ** 2 + (w - z) ** 2 <= r2) n++; });
    return Math.min(1, n / CROWD_FULL);
  });
}

/** Each element's y-spread in world units: SPREAD_MAX × crowding × a seeded factor in [0.25, 1). */
export function ySpread(elements: readonly Planar[]): number[] {
  return crowding(elements).map((c, i) => SPREAD_MAX * c * (0.25 + 0.75 * hash('y:' + elements[i]!.id)));
}

/** Deterministic places for free notes inside the notes wedge, seeded by id. */
export function freeNotePositions(ids: readonly string[], layout: Layout): Planar[] {
  const w = layout.wedges.find((x) => x.notes)!;
  const [r0, r1] = NOTE_BAND;
  return ids.map((id) => ({
    id,
    a: w.a0 + (w.a1 - w.a0) * (0.15 + 0.7 * hash('a:' + id)),
    r: r0 + (r1 - r0) * hash('r:' + id),
  }));
}

/** Every constellation's angular arc and radial band (its members' radii), plus 'notes' for free notes. */
export function constellations(data: MockData, layout: Layout): Record<string, Constellation> {
  const out: Record<string, Constellation> = {};
  for (const arc of layout.arcs) out[arc.id] = { id: arc.id, a0: arc.a0, a1: arc.a1, r0: Infinity, r1: -Infinity };
  for (const m of [...data.tools, ...data.needs]) {
    const c = out[m.cluster], p = layout.pos[m.id];
    if (!c || !p) continue;
    c.r0 = Math.min(c.r0, p[1]);
    c.r1 = Math.max(c.r1, p[1]);
  }
  for (const c of Object.values(out)) if (c.r0 > c.r1) { c.r0 = RADII.plateInner; c.r1 = RADII.cellInner; }
  const w = layout.wedges.find((x) => x.notes)!;
  out['notes'] = { id: 'notes', a0: w.a0, a1: w.a1, r0: NOTE_BAND[0], r1: NOTE_BAND[1] };
  return out;
}

/** Every star, need and free note with its resting height, y-spread and world position. */
export function freeElements(
  data: MockData,
  layout: Layout,
  statusOf: (id: string) => NodeStatus,
  notes: readonly Planar[] = [],
): FreeElement[] {
  const pos = (id: string) => layout.pos[id]!;
  const list: Omit<FreeElement, 'spread' | 'world'>[] = [
    ...data.tools.map((t) => ({ id: t.id, kind: 'tool' as const, constellation: t.cluster, a: pos(t.id)[0], r: pos(t.id)[1], base: baseY('tool', statusOf(t.id)) })),
    ...data.needs.map((n) => ({ id: n.id, kind: 'need' as const, constellation: n.cluster, a: pos(n.id)[0], r: pos(n.id)[1], base: baseY('need', 0) })),
    ...notes.map((n) => ({ ...n, kind: 'note' as const, constellation: 'notes', base: baseY('tool', 0) })),
  ];
  const spread = ySpread(list);
  return list.map((e, i) => ({ ...e, spread: spread[i]!, world: polar(e.a, e.r, e.base + spread[i]!) }));
}
