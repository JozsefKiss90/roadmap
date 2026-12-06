/**
 * The map's anchors (spec revision 3, D1 and Testing, AC-1; ticket 32): every position the panel
 * draws from, as plain numbers rounded to 1e-6, so a JSON comparison holds them exactly. A drawing
 * may add geometry above or beside its anchors, never move one. Pure: no three.js scene, no DOM, so
 * Node tests it; the hook (`metaPanel.anchors()`) adds what only the page knows: the pick targets'
 * ids and the camera.
 *
 * The baseline is captures/redesign-21/anchors.json (scripts/anchors-baseline.mjs writes it once);
 * scripts/check-21/03-anchors.mjs compares the page with it.
 */
import { CENTRE_RADIUS, CLUSTER_Y, LIFT, NEED_Y, polar, RADII, STAR_Y } from '../layout/index.ts';
import { bandSectors } from '../assets/l4-constellation-arc/bands.ts';
import { constellations } from '../layout/index.ts';
import type { MetaContext } from './context.ts';

/** A number rounded to 1e-6 (and -0 read as 0), so the anchors compare exactly as JSON. */
const n = (x: number) => { const r = Math.round(x * 1e6) / 1e6; return Object.is(r, -0) ? 0 : r; };
const v = (p: readonly number[]) => p.map(n);

export interface MapAnchors {
  radii: Record<string, number | number[]>;
  heights: { LIFT: number; NEED_Y: number; STAR_Y: number; CLUSTER_Y: number };
  wedges: { id: string; a0: number; a1: number; mid: number; notes: boolean }[];
  /** Stars, needs and free notes at rest: angle, radius, y-spread and world position. */
  elements: { id: string; kind: string; a: number; r: number; spread: number; world: number[] }[];
  /** The gem slots (ctx.cartouches). */
  gems: { id: string; tier: string; a: number; r: number; a0: number; a1: number; r0: number; r1: number; world: number[] }[];
  /** The tier dial's numeral and sign places. */
  sigils: { tier: string; numeral: number[]; zodiac: number[] }[];
  /** The constellation bands (bandSectors). */
  bands: unknown[];
  /** Where each tier and the notes wedge's HTML label is anchored, and where a tier's arcs and flights aim. */
  labels: { id: string; at: number[] }[];
  tierAnchors: { id: string; at: number[] }[];
}

/** Rounds every number in a plain value (for the bands, whose shape belongs to their module). */
function rounded(value: unknown): unknown {
  if (typeof value === 'number') return n(value);
  if (Array.isArray(value)) return value.map(rounded);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, rounded(x)]));
  return value;
}

/** The anchors of the map for one data state, at rest (no focus). */
export function mapAnchors(ctx: MetaContext, state: Parameters<MetaContext['sceneNodes']>[0] = 'mock', cat: Parameters<MetaContext['sceneNodes']>[1] = 'dim'): MapAnchors {
  const radii: Record<string, number | number[]> = { CENTRE_RADIUS };
  for (const [k, x] of Object.entries(RADII)) radii[k] = Array.isArray(x) ? x.map(n) : n(x as number);
  const elements = ctx.elements(ctx.sceneNodes(state, cat, ''))
    .map((e) => ({ id: e.id, kind: e.kind, a: n(e.a), r: n(e.r), spread: n(e.spread), world: v(e.world) }))
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return {
    radii,
    heights: { LIFT, NEED_Y, STAR_Y, CLUSTER_Y },
    wedges: ctx.wedges.map((w) => ({ id: w.id, a0: n(w.a0), a1: n(w.a1), mid: n(w.mid), notes: w.notes })),
    elements,
    gems: ctx.cartouches.map((c) => ({ id: c.id, tier: c.tier, a: n(c.a), r: n(c.r), a0: n(c.a0), a1: n(c.a1), r0: n(c.r0), r1: n(c.r1), world: v(c.world) })),
    sigils: ctx.sigils.map((s) => ({ tier: s.tier, numeral: v(s.numeralAt.world), zodiac: v(s.zodiacAt.world) })),
    bands: rounded(bandSectors(ctx.layout.arcs, constellations(ctx.data, ctx.layout))) as unknown[],
    labels: ctx.wedges.map((w) => ({ id: w.id, at: v(polar(w.mid, w.notes ? RADII.notesLabel : RADII.tierLabel, 0)) })),
    tierAnchors: ctx.wedges.filter((w) => !w.notes).map((w) => ({ id: w.id, at: v(polar(w.mid, RADII.tierAnchor, 0)) })),
  };
}

/** Where two anchor sets differ, as dotted paths (at most `limit`); empty when they are equal. */
export function anchorDiff(a: unknown, b: unknown, path = '', out: string[] = [], limit = 20): string[] {
  if (out.length >= limit) return out;
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || (a === null) !== (b === null)) { out.push(`${path || '.'}: ${JSON.stringify(a)?.slice(0, 80)} → ${JSON.stringify(b)?.slice(0, 80)}`); return out; }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${path}: length ${a.length} → ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) anchorDiff(a[i], b[i], `${path}[${i}]`, out, limit);
    return out;
  }
  if (a && typeof a === 'object') {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    for (const k of keys) anchorDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k, out, limit);
    return out;
  }
  if (a !== b) out.push(`${path}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
  return out;
}
