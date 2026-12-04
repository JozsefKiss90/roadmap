// L7.1 to L7.3: the neighbourhood sets against the original prototype's, and the three factories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { metaContext, type MetaData } from '../../meta/context.ts';
import { createToolStar } from '../l5-tool-star/factory.ts';
import { MOCK_STARS, mockNodes } from '../l5-tool-star/demo.ts';
import { createServeArcs, SERVE_ALPHA } from '../l7-serve-arcs/factory.ts';
import { createConstellationRibbons } from '../l7-constellation-ribbons/factory.ts';
import { constellationRibbons, relatesTo, ribbonWidth, type RibbonData } from '../l7-constellation-ribbons/ribbons.ts';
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
const outsideCentre = (mesh: THREE.Mesh) => {
  const p = mesh.geometry.attributes.position!;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < CENTRE_RADIUS_WORLD) return false;
  return true;
};
type Probe = Record<string, unknown> & { level: { one: number; near: number }; one: unknown[]; near: unknown[]; pulse: number; time: number };

test('focus beams: two meshes, one-hop brighter and wider than two-hop, pulses only with motion, nothing without focus', () => {
  const h = createFocusBeams({ theme: 'dark', neighbourhood: ctx.neighbourhood, worldOf: ctx.worldOf, nodes }, look);
  const [near, one] = meshes(h.group);
  assert.equal(meshes(h.group).length, 2);
  h.update(0, { reduced: false, tier: 'high' });
  assert.ok(!one!.visible && !near!.visible);
  h.update(0.1, { reduced: false, tier: 'high', focus: 'tool:gas-town' });
  const p = h.group.userData.probe() as Probe;
  assert.deepEqual(p.one, original('tool:gas-town').one);
  assert.deepEqual(p.near, original('tool:gas-town').near);
  assert.ok(p.level.one > 2 * p.level.near);
  assert.ok(one!.visible && near!.visible && outsideCentre(one!) && outsideCentre(near!));
  assert.ok(p.pulse > 0);
  h.update(0.5, { reduced: true, tier: 'high', focus: 'tool:gas-town' });
  const r = h.group.userData.probe() as Probe;
  assert.equal(r.pulse, 0);
  assert.equal(r.time, 0);
  h.update(0, { reduced: true, tier: 'high', focus: 'T2' });
  assert.ok(!one!.visible && !near!.visible);
  h.dispose();
});

test('serve arcs: one mesh, an arc per serve edge of an implemented tool, dimmed under focus, no flow under reduced motion', () => {
  const h = createServeArcs({ theme: 'dark', pairs: ctx.serveEdges, worldOf: ctx.worldOf, nodes }, look);
  assert.equal(meshes(h.group).length, 1);
  h.update(0, { reduced: true, tier: 'high' });
  const rest = h.group.userData.probe() as { arcs: number; alpha: number; flow: number };
  assert.equal(rest.arcs, ctx.serveEdges(nodes).length);
  assert.ok(rest.arcs > 0 && outsideCentre(meshes(h.group)[0]!));
  assert.equal(rest.alpha, SERVE_ALPHA.rest);
  assert.equal(rest.flow, 0);
  h.update(0, { reduced: true, tier: 'high', focus: 'N23' });
  assert.equal((h.group.userData.probe() as { alpha: number }).alpha, SERVE_ALPHA.focus);
  h.update(0, { reduced: true, tier: 'high', focus: null });
  assert.equal((h.group.userData.probe() as { alpha: number }).alpha, SERVE_ALPHA.rest);
  h.dispose();
});

test('constellation ribbons: counts as the original matrix counts, width by count, the focus\'s ribbons brightened', () => {
  const ribbons = constellationRibbons(data as unknown as RibbonData, ctx.layout);
  // app.js matrix(): an edge with one end in each of two different clusters counts for that pair
  const clusterOf = (id: string) => data.tools.find((t) => t.id === id)?.cluster ?? data.needs.find((n) => n.id === id)?.cluster ?? (data.clusters.some((c) => c.id === id) ? id : null);
  const expected = new Map<string, number>();
  data.edges.forEach((e) => { const a = clusterOf(e.s), b = clusterOf(e.t); if (a && b && a !== b) { const k = [a, b].sort().join('|'); expected.set(k, (expected.get(k) ?? 0) + 1); } });
  assert.deepEqual(new Map(ribbons.map((r) => [`${r.a}|${r.b}`, r.count])), expected);
  for (let i = 1; i < ribbons.length; i++) assert.ok(ribbonWidth(ribbons[i]!.count, ribbons[0]!.count) <= ribbonWidth(ribbons[i - 1]!.count, ribbons[0]!.count));
  assert.ok(relatesTo(ribbons.find((r) => r.a === '2E' || r.b === '2E')!, '2E'));
  assert.ok(!relatesTo(ribbons[0]!, ''));

  const h = createConstellationRibbons({ theme: 'dark', ribbons }, look);
  assert.equal(meshes(h.group).length, 1);
  assert.ok(outsideCentre(meshes(h.group)[0]!));
  h.update(0, { reduced: true, tier: 'high', focus: '2E' });
  const p = h.group.userData.probe() as { ribbons: { a: string; b: string; lit: boolean }[]; level: { rest: number; lit: number }; flow: number };
  assert.deepEqual(p.ribbons.filter((r) => r.lit).map((r) => `${r.a}|${r.b}`), ribbons.filter((r) => r.a === '2E' || r.b === '2E').map((r) => `${r.a}|${r.b}`));
  assert.ok(p.level.lit > p.level.rest);
  assert.equal(p.flow, 0);
  h.update(0, { reduced: true, tier: 'high', focus: null });
  assert.ok((h.group.userData.probe() as typeof p).ribbons.every((r) => !r.lit));
  h.dispose();
});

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
