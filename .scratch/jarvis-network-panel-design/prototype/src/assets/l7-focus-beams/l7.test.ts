// L7.1 and L7.2: the neighbourhood sets against the original prototype's, and the two factories (v2, ticket 38).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { metaContext, type MetaData } from '../../meta/context.ts';
import { createToolStar } from '../l5-tool-star/factory.ts';
import { MOCK_STARS, mockNodes } from '../l5-tool-star/demo.ts';
import { createServeArcs } from '../l7-serve-arcs/factory.ts';
import { createFocusBeams } from './factory.ts';
import { relatedTo } from './hood.ts';

const data = mock as unknown as MetaData;
const ctx = metaContext(data);
const nodes = ctx.sceneNodes('mock', 'dim', '');

/**
 * The original prototype's neighbourhood, line for line: app.js builds byId and adj (lines 36 to 43)
 * and sceneState() builds `one` and `near` (lines 384 to 390). Read from
 * .scratch/agentic-os-observability/prototype/src/app.js; only the data source differs.
 */
function original(focus: string): { one: [string, string][]; near: [string, string][] } {
  const D = data;
  const byId: Record<string, { kind: string }> = {};
  D.tiers.forEach((t) => (byId[t.id] = { ...t, kind: 'tier' }));
  D.clusters.forEach((c) => (byId[c.id] = { ...c, kind: 'cluster' }));
  D.needs.forEach((n) => (byId[n.id] = { ...n, kind: 'need' }));
  D.tools.forEach((t) => (byId[t.id] = { ...t, kind: 'tool' }));
  const adj: Record<string, [string, unknown][]> = {};
  D.edges.forEach((e) => { (adj[e.s] ||= []).push([e.t, e]); (adj[e.t] ||= []).push([e.s, e]); });
  const S = { focus };
  const f = byId[S.focus];
  const one: [string, string][] = [], near: [string, string][] = [];
  if (f && f.kind !== 'tier') {
    const hop = (adj[S.focus] || []).map(([b]) => b).filter((b) => byId[b] && byId[b].kind !== 'tier');
    hop.forEach((b) => one.push([S.focus, b]));
    hop.forEach((b) => (adj[b] || []).slice(0, 24).forEach(([c]) => { if (c !== S.focus && byId[c] && byId[c].kind !== 'tier') near.push([b, c]); }));
  }
  return { one, near };
}

const SAMPLES = ['tool:gas-town', 'tool:herdr', 'tool:langfuse', 'N23', 'N25', '5F', '2E', 'T2', '', 'nothing'];

test('the neighbourhood equals the original prototype\'s one and near, pair for pair, for sample focus targets', () => {
  for (const focus of SAMPLES) assert.deepEqual(ctx.neighbourhood(focus), original(focus), focus);
});

test('the neighbourhood equals the original\'s for every tool, need, cluster and tier of the mock data', () => {
  const ids = [...data.tools, ...data.needs, ...data.clusters, ...data.tiers].map((x) => x.id);
  const differ = ids.filter((id) => JSON.stringify(ctx.neighbourhood(id)) !== JSON.stringify(original(id)));
  assert.deepEqual(differ, []);
});

test('related ids: the focus and every end of its pairs; none for no focus, an unknown id or a tier', () => {
  const set = relatedTo(ctx, 'tool:gas-town')!;
  const hood = original('tool:gas-town');
  assert.ok(set.has('tool:gas-town'));
  for (const [a, b] of [...hood.one, ...hood.near]) assert.ok(set.has(a) && set.has(b));
  assert.equal(set.size, new Set(['tool:gas-town', ...hood.one.flat(), ...hood.near.flat()]).size);
  assert.equal(relatedTo(ctx, ''), null);
  assert.equal(relatedTo(ctx, 'T2'), null);
  assert.equal(relatedTo(ctx, 'nothing'), null);
});

function meshes(group: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
}
const shown = (group: THREE.Object3D) => meshes(group).filter((m) => m.visible);
/** Every segment's end points (a line's instanceStart and instanceEnd, its unused slots too) lie outside the reserved centre. */
const outsideCentre = (mesh: THREE.Mesh) => {
  const s = mesh.geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute;
  const e = mesh.geometry.getAttribute('instanceEnd') as THREE.InterleavedBufferAttribute;
  for (let i = 0; i < s.count; i++) {
    if (Math.hypot(s.getX(i), s.getZ(i)) < CENTRE_RADIUS_WORLD || Math.hypot(e.getX(i), e.getZ(i)) < CENTRE_RADIUS_WORLD) return false;
  }
  return true;
};
type Probe = Record<string, unknown> & {
  level: { one: number; near: number }; width: { one: number; near: number }; dashed: { one: boolean; near: boolean };
  one: unknown[]; near: unknown[]; pulse: number; time: number; grow: number; shown: { one: boolean; near: boolean };
};
const onRest = (dt: number, more: Record<string, unknown> = {}) => [dt, { reduced: true, tier: 'high' as const, ...more }] as const;

test('focus beams (ticket 38): nothing at rest; under a focus its one-hop and two-hop pairs, apart without colour', () => {
  const h = createFocusBeams({ theme: 'dark', neighbourhood: ctx.neighbourhood, worldOf: ctx.worldOf, nodes }, look);
  h.update(...onRest(0));
  assert.deepEqual(shown(h.group), [], 'no relation line at rest');
  h.update(...onRest(0.1, { focus: 'tool:gas-town' }));
  const p = h.group.userData.probe() as Probe;
  assert.deepEqual(p.one, original('tool:gas-town').one);
  assert.deepEqual(p.near, original('tool:gas-town').near);
  assert.ok(p.shown.one && p.shown.near);
  // one hop: cores and halo; two hops: cores only (no halo), dashed, narrower and dimmer
  assert.equal(shown(h.group).length, 3);
  assert.ok(p.width.one > p.width.near && p.level.one > 1.5 * p.level.near);
  assert.ok(!p.dashed.one && p.dashed.near);
  for (const m of shown(h.group)) assert.ok(outsideCentre(m), m.name);
  h.update(...onRest(0, { focus: 'T2' }));
  assert.deepEqual(shown(h.group), [], 'a tier focus draws none');
  h.update(...onRest(0, { focus: null }));
  assert.deepEqual(shown(h.group), []);
  h.dispose();
});

test('focus beams: today\'s timing; pulses and a draw-out with motion, none under reduced motion', () => {
  const h = createFocusBeams({ theme: 'dark', neighbourhood: ctx.neighbourhood, worldOf: ctx.worldOf, nodes }, look);
  h.update(0, { reduced: false, tier: 'high' });
  h.update(0.1, { reduced: false, tier: 'high', focus: 'tool:gas-town' });
  const p = h.group.userData.probe() as Probe;
  assert.ok(p.pulse > 0 && p.time > 0 && p.grow > 0 && p.grow < 1, `grow ${p.grow}`);
  for (let i = 0; i < 40; i++) h.update(1 / 60, { reduced: false, tier: 'high', focus: 'tool:gas-town' });
  assert.equal((h.group.userData.probe() as Probe).grow, 1, 'drawn out in under 0.7 s');
  h.update(0.5, { reduced: true, tier: 'high', focus: 'N23' });
  const r = h.group.userData.probe() as Probe;
  assert.equal(r.pulse, 0);
  assert.equal(r.time, 0);
  assert.equal(r.grow, 1);
  h.dispose();
});

test('serve arcs (ticket 38): none at rest; the hovered or focused element\'s own serve arcs, one line object', () => {
  const clusterOf = (id: string) => data.tools.find((t) => t.id === id)?.cluster ?? null;
  const h = createServeArcs({ theme: 'dark', pairs: ctx.serveEdges, worldOf: ctx.worldOf, nodes, clusterOf }, look);
  const probe = () => h.group.userData.probe() as { arcs: number; pairs: [string, string][]; shown: boolean; flow: number };
  const all = ctx.serveEdges(nodes);
  h.update(...onRest(0));
  assert.equal(probe().arcs, 0);
  assert.deepEqual(shown(h.group), [], 'no relation line at rest');
  h.update(...onRest(0, { hover: 'tool:gas-town' }));
  assert.deepEqual(probe().pairs, all.filter(([t]) => t === 'tool:gas-town'));
  assert.ok(probe().arcs > 0 && shown(h.group).length === 2 && shown(h.group).every(outsideCentre));
  h.update(...onRest(0, { focus: 'N23' }));
  assert.deepEqual(probe().pairs, all.filter(([, n]) => n === 'N23'));
  const cluster = clusterOf(all[0]![0])!;
  h.update(...onRest(0, { focus: cluster }));
  assert.deepEqual(probe().pairs, all.filter(([t]) => clusterOf(t) === cluster));
  h.update(...onRest(0, { focus: null, hover: null }));
  assert.deepEqual(shown(h.group), []);
  assert.equal(probe().flow, 0);
  h.dispose();
});

// The constellation ribbons' test (L7.3) was retired with the asset: removed in spec revision 3 (D2, R5; ticket 32).

test('the tool star: under a focus, stars outside its neighbourhood dim and sink; clearing the focus restores them', () => {
  const h = createToolStar({ theme: 'dark', stars: MOCK_STARS, related: (f) => relatedTo(ctx, f) }, look);
  const formOf = h.group.userData.formOf as (id: string) => { at: number[]; opacity: number; edge: number; dimmed: number };
  const state = { reduced: true, tier: 'high' as const, nodes: mockNodes('dim') };
  const related = relatedTo(ctx, 'tool:gas-town')!;
  const inside = [...related].find((id) => id !== 'tool:gas-town' && id.startsWith('tool:'))!;
  const outside = MOCK_STARS.find((s) => !related.has(s.id) && s.status === 1)!.id;
  h.update(0, state);
  const before = { inside: formOf(inside), outside: formOf(outside) };
  h.update(0, { ...state, focus: 'tool:gas-town' });
  const under = { inside: formOf(inside), outside: formOf(outside) };
  assert.deepEqual(under.inside, before.inside);
  assert.equal(under.outside.dimmed, 1);
  assert.ok(under.outside.opacity < before.outside.opacity && under.outside.edge < before.outside.edge);
  assert.ok(under.outside.at[1]! < before.outside.at[1]! && under.outside.at[1]! > 0);
  h.update(0, { ...state, focus: 'T2' });
  assert.deepEqual(formOf(outside), before.outside);
  h.update(0, { ...state, focus: 'tool:gas-town' });
  h.update(0, { ...state, focus: null });
  assert.deepEqual(formOf(outside), before.outside);
  h.dispose();
});
