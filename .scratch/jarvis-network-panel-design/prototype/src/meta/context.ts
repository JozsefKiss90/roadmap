/**
 * What the meta prototype knows about the data before anything is drawn: the layout maths applied to
 * the mock dataset, the scene state the existing galaxy module receives (sceneState() in the Jarvis
 * prototype's app.js), and every element's world position. Pure: no three.js scene objects, no DOM.
 * Real factories and stand-ins both read positions from here, so they agree with the picking.
 */
import type { NodeState } from '../contract.ts';
import {
  clusterCartouches, freeElements, freeNotePositions, galaxyLayout, galaxyNodes, polar, RADII, sigilRing,
  type Cartouche, type FreeElement, type GalaxyNode, type Layout, type MockData, type Planar, type Sigil, type Vec3,
} from '../layout/index.ts';

/** The name of the empty group at the Galaxy Centre: the mount point for the future centrepiece. */
export { MOUNT_NAME } from '../assets/l3-galaxy-centre/factory.ts';

export interface MetaData extends MockData {
  generated: string;
  tiers: { id: string; label: string; summary?: string }[];
  clusters: { id: string; tier: string; label: string }[];
  tools: { id: string; tier: string; cluster: string; label: string; kind: string; presence: string; decision_class: string; summary?: string }[];
  needs: { id: string; cluster: string; label: string }[];
  edges: { s: string; t: string; k: string; g?: string }[];
  mock: {
    status: Record<string, 'implemented' | 'retired' | 'catalogued'>;
    live: Record<string, 'active' | 'idle' | 'attention'>;
  };
}

export type DataState = 'mock' | 'day1';
export type Catalogued = 'dim' | 'hide';
export type ElementKind = 'tool' | 'need' | 'cluster' | 'tier' | 'note';
export type Nodes = Record<string, NodeState>;

export interface MetaContext {
  data: MetaData;
  layout: Layout;
  /** tools, needs and clusters, as the existing galaxy's node list */
  nodes: GalaxyNode[];
  cartouches: Cartouche[];
  sigils: Sigil[];
  /** free notes in the notes wedge (the mock dataset has none; only demo notes when asked for) */
  notes: Planar[];
  /** tier and notes wedges with their label anchors */
  wedges: { id: string; a0: number; a1: number; mid: number; notes: boolean }[];
  kindOf(id: string): ElementKind | null;
  /** A tool's status name in a data state. */
  status(id: string, state: DataState): 'implemented' | 'retired' | 'catalogued';
  live(id: string, state: DataState): 'active' | 'idle' | 'attention' | undefined;
  /** The scene state's nodes, encoded as the existing galaxy module's update() receives them. */
  sceneNodes(state: DataState, cat: Catalogued, focus: string): Nodes;
  /** Serve edges from implemented tools to needs. */
  serveEdges(nodes: Nodes): [string, string][];
  /** The focus's one-hop and two-hop neighbourhood (app.js sceneState: one and near). */
  neighbourhood(focus: string): { one: [string, string][]; near: [string, string][] };
  /** Stars, needs and free notes with their y-spread, for a scene state (memoised on the object). */
  elements(nodes: Nodes): FreeElement[];
  /** An element's world position: stars, needs, notes, cluster cartouches, tier anchors. */
  worldOf(id: string, nodes: Nodes): Vec3 | null;
}

/** `notes`: free-note ids to place in the notes wedge (the mock dataset has none; `#notes=demo` asks for demo ones). */
export function metaContext(data: MetaData, options: { notes?: readonly string[] } = {}): MetaContext {
  const layout = galaxyLayout(data);
  const nodes = galaxyNodes(data, layout);
  const cartouches = clusterCartouches(data, layout);
  const sigils = sigilRing(layout);
  const notes: Planar[] = freeNotePositions(options.notes ?? [], layout);
  const wedges = layout.wedges.map((w) => ({ id: w.id, a0: w.a0, a1: w.a1, mid: (w.a0 + w.a1) / 2, notes: !!w.notes }));
  const kinds = new Map<string, ElementKind>();
  data.tiers.forEach((t) => kinds.set(t.id, 'tier'));
  data.clusters.forEach((c) => kinds.set(c.id, 'cluster'));
  data.needs.forEach((n) => kinds.set(n.id, 'need'));
  data.tools.forEach((t) => kinds.set(t.id, 'tool'));
  notes.forEach((n) => kinds.set(n.id, 'note'));
  const adj: Record<string, string[]> = {};
  data.edges.forEach((e) => { (adj[e.s] ||= []).push(e.t); (adj[e.t] ||= []).push(e.s); });
  const servesByNeed: Record<string, string[]> = {};
  data.edges.filter((e) => e.k === 'serves').forEach((e) => (servesByNeed[e.t] ||= []).push(e.s));
  const cartoucheOf = new Map(cartouches.map((c) => [c.id, c]));
  const wedgeOf = new Map(wedges.map((w) => [w.id, w]));

  const status: MetaContext['status'] = (id, state) => (state === 'mock' && data.mock.status[id]) || 'catalogued';
  const live: MetaContext['live'] = (id, state) => (state === 'mock' ? data.mock.live[id] : undefined);
  const CODE = { catalogued: 0, implemented: 1, retired: 2 } as const;
  const LIVE = { active: 1, idle: 2, attention: 3 } as const;

  const memo = new WeakMap<Nodes, { list: FreeElement[]; byId: Map<string, FreeElement> }>();
  const placed = (n: Nodes) => {
    let hit = memo.get(n);
    if (!hit) {
      const list = freeElements(data, layout, (id) => (n[id]?.status ?? 0) as 0 | 1 | 2, notes);
      hit = { list, byId: new Map(list.map((e) => [e.id, e])) };
      memo.set(n, hit);
    }
    return hit;
  };

  return {
    data, layout, nodes, cartouches, sigils, notes, wedges,
    kindOf: (id) => kinds.get(id) ?? null,
    status, live,
    sceneNodes(state, cat, focus) {
      const out: Nodes = {};
      data.tools.forEach((t) => {
        const st = status(t.id, state), lv = live(t.id, state);
        out[t.id] = { status: CODE[st], live: lv ? LIVE[lv] : 0, hidden: cat === 'hide' && st === 'catalogued' && focus !== t.id };
      });
      const implemented = (id: string) => out[id]?.status === 1;
      data.needs.forEach((n) => (out[n.id] = { status: (servesByNeed[n.id] || []).some(implemented) ? 1 : 0, live: 0 }));
      data.clusters.forEach((c) => (out[c.id] = { status: data.tools.some((t) => t.cluster === c.id && implemented(t.id)) ? 1 : 0, live: 0 }));
      return out;
    },
    serveEdges: (n) => data.edges.filter((e) => e.k === 'serves' && n[e.s]?.status === 1).map((e) => [e.s, e.t]),
    neighbourhood(focus) {
      const one: [string, string][] = [], near: [string, string][] = [];
      const k = kinds.get(focus);
      if (!k || k === 'tier') return { one, near };
      const ok = (id: string) => kinds.has(id) && kinds.get(id) !== 'tier';
      const hop = (adj[focus] || []).filter(ok);
      hop.forEach((b) => one.push([focus, b]));
      hop.forEach((b) => (adj[b] || []).slice(0, 24).forEach((c) => { if (c !== focus && ok(c)) near.push([b, c]); }));
      return { one, near };
    },
    elements: (n) => placed(n).list,
    worldOf(id, n) {
      const free = placed(n).byId.get(id);
      if (free) return free.world;
      const c = cartoucheOf.get(id);
      if (c) return c.world;
      const w = wedgeOf.get(id);
      if (w && !w.notes) return polar(w.mid, RADII.tierAnchor, 0);
      return null;
    },
  };
}
