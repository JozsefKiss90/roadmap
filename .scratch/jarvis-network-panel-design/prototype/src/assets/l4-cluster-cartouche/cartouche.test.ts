// L4.1 cluster-cartouche: which cluster is lit, how each tile reads a frame's state, and the v4
// crystal (ticket 35, spec revision 3 D7) the factory draws for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import * as THREE from 'three';
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import type { LookReport } from '../../look/index.ts';
import type { AssetState } from '../../contract.ts';
import { cartoucheFlags, litClusters, mockStatusOf } from './lit.ts';
import { createClusterCartouche } from './factory.ts';
import { crystalSize } from './crystal.ts';
import { cartoucheProps } from './compose.ts';
import { metaContext } from '../../meta/context.ts';

const data = mock as unknown as MockData & { mock: { status: Record<string, string> } };

test('a cluster is lit exactly when one of its tools is implemented', () => {
  const tiny = {
    tools: [
      { id: 't1', tier: 'T0', cluster: 'A' }, { id: 't2', tier: 'T0', cluster: 'A' },
      { id: 't3', tier: 'T0', cluster: 'B' }, { id: 't4', tier: 'T0', cluster: 'C' },
    ],
    clusters: [{ id: 'A', tier: 'T0' }, { id: 'B', tier: 'T0' }, { id: 'C', tier: 'T0' }, { id: 'D', tier: 'T0' }],
  };
  const status: Record<string, 0 | 1 | 2> = { t1: 0, t2: 1, t3: 2, t4: 0 };
  assert.deepEqual(litClusters(tiny, (id) => status[id] ?? 0), ['A']);
});

test('in the mock data, 19 of the 57 clusters are lit: 7C is, 0A is not', () => {
  const lit = litClusters(data, mockStatusOf(data));
  assert.equal(lit.length, 19);
  assert.ok(lit.includes('7C'));
  assert.ok(!lit.includes('0A'));
});

test('a tile reads hover, focus and dimming from the frame state', () => {
  const tile = { id: 'A', tier: 'T0' };
  const other = { id: 'B', tier: 'T1' };
  const lit = new Set(['A']);
  const clusterOf = { 'tool:x': 'A' };
  assert.deepEqual(cartoucheFlags(tile, {}, lit, clusterOf), { lit: true, hover: false, focus: false, dim: false });
  assert.deepEqual(cartoucheFlags(other, { hover: 'B' }, lit, clusterOf), { lit: false, hover: true, focus: false, dim: false });
  // focusing a cluster focuses its tile and dims every other one
  assert.deepEqual(cartoucheFlags(tile, { focus: 'A' }, lit, clusterOf), { lit: true, hover: false, focus: true, dim: false });
  assert.equal(cartoucheFlags(other, { focus: 'A' }, lit, clusterOf).dim, true);
  // focusing a tier dims the tiles of every other tier
  assert.equal(cartoucheFlags(tile, { focus: 'T0' }, lit, clusterOf).dim, false);
  assert.equal(cartoucheFlags(other, { focus: 'T0' }, lit, clusterOf).dim, true);
  // focusing a star keeps its own cluster's tile and dims the rest
  assert.equal(cartoucheFlags(tile, { focus: 'tool:x' }, lit, clusterOf).dim, false);
  assert.equal(cartoucheFlags(other, { focus: 'tool:x' }, lit, clusterOf).dim, true);
  // the scene's nodes, when given, say what is lit
  assert.equal(cartoucheFlags(tile, { nodes: { A: { status: 0, live: 0 } } }, lit, clusterOf).lit, false);
  assert.equal(cartoucheFlags(other, { nodes: { B: { status: 1, live: 0 } } }, lit, clusterOf).lit, true);
});

const tiles = clusterCartouches(data, galaxyLayout(data));
const LIT = litClusters(data, mockStatusOf(data));
const rest: AssetState = { reduced: true, tier: 'high' };
type Form = { lit: boolean; h: number; w: number; hover: boolean; focus: boolean; dim: boolean };
const formOf = (handle: { group: THREE.Group }, id: string) => (handle.group.userData.formOf as (id: string) => Form | null)(id)!;
const named = (handle: { group: THREE.Group }, name: string) => handle.group.getObjectByName(name) as THREE.Mesh;

test('one crystal per cluster, standing on its gem slot; the pick target answers for all 57 and names the lit ones', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  handle.update(1 / 60, rest);
  const pick = handle.pick![0]! as THREE.InstancedMesh;
  assert.equal(handle.pick!.length, 1);
  assert.equal(pick.userData.ids.length, 57);
  assert.deepEqual([...pick.userData.lit].sort(), [...LIT].sort());
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  tiles.forEach((c, i) => {
    pick.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    assert.equal(pick.userData.ids[i], c.id);
    assert.ok(Math.abs(p.x - c.world[0]) < 1e-6 && p.y === 0 && Math.abs(p.z - c.world[2]) < 1e-6, c.id);
  });
  handle.dispose();
});

test('a lit crystal is drawn at the lit size and an unlit one at the unlit size, from the props or the scene nodes', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: ['7C'] }, look);
  handle.update(1 / 60, rest);
  assert.deepEqual(formOf(handle, '7C'), { ...crystalSize(true), lit: true, hover: false, focus: false, dim: false });
  assert.deepEqual(formOf(handle, '0A'), { ...crystalSize(false), lit: false, hover: false, focus: false, dim: false });
  handle.update(1 / 60, { ...rest, nodes: { '0A': { status: 1, live: 0 } } });
  assert.equal(formOf(handle, '0A').lit, true);
  assert.equal(formOf(handle, '7C').lit, false);
  handle.update(1 / 60, { ...rest, hover: '7C' });
  assert.equal(formOf(handle, '7C').hover, true);
  handle.update(1 / 60, { ...rest, focus: '7C' });
  assert.deepEqual([formOf(handle, '7C').focus, formOf(handle, '0A').dim], [true, true]);
  handle.dispose();
});

test('two passes, neither writing depth, the front translucent; the glass never blooms, the lit edges and the glint do; no points (recolour 3)', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  const back = named(handle, 'crystals:back'), front = named(handle, 'crystals:front');
  const mb = back.material as THREE.ShaderMaterial, mf = front.material as THREE.ShaderMaterial;
  assert.deepEqual([mb.side, mb.depthWrite, mb.transparent, back.renderOrder], [THREE.BackSide, false, true, 5]);
  assert.deepEqual([mf.side, mf.depthWrite, mf.transparent, front.renderOrder], [THREE.FrontSide, false, true, 6]);
  assert.equal(back.geometry, front.geometry, 'one hull geometry, drawn twice');
  assert.ok((mf.uniforms.uAlpha!.value as number) + (mf.uniforms.uFresnelAlpha!.value as number) < 1, 'front alpha < 1');
  for (const o of [back, front]) assert.equal(o.layers.isEnabled(look.layers.bloom), false, `${o.name}: glass never blooms`);
  const bloomed: string[] = [];
  handle.group.traverse((o) => { if (o.layers.isEnabled(look.layers.bloom)) bloomed.push(o.name); });
  assert.deepEqual(bloomed.sort(), ['crystals:edges:core', 'crystals:edges:halo', 'crystals:glint:core', 'crystals:glint:halo'].sort());
  // recolour 3 (the owner, 2026-12-07: "Remove the small white dots"): a lit crystal draws no vertex nodes and no specks
  const points: string[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Points).isPoints) points.push(o.name); });
  assert.deepEqual(points, [], 'no point sets');
  for (const name of ['crystals:nodes', 'crystals:specks']) assert.equal(handle.group.getObjectByName(name), undefined, `${name} is gone`);
  handle.dispose();
});

test('the glint is one bright edge travelling round the lit crystals every 9 s; static under reduced motion and on the low tier', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  const glint = named(handle, 'crystals:glint:core');
  const at = () => { glint.updateWorldMatrix(true, false); return glint.matrixWorld.toArray().map((v) => Number(v.toFixed(5))).join(); };
  handle.update(0, rest);
  assert.equal(glint.visible, false, 'reduced motion: no glint');
  const live: AssetState = { reduced: false, tier: 'high' };
  handle.update(0.3, live);
  assert.equal(glint.visible, true);
  const first = at();
  handle.update(1.1, live);
  assert.notEqual(at(), first, 'it travels');
  handle.update(9 - 1.1, live);
  assert.equal(at(), first, 'and comes round again after 9 s');
  handle.update(0.3, { reduced: false, tier: 'low' });
  assert.equal(glint.visible, false, 'the low tier: no glint');
  handle.dispose();
});

test('focus sends one pulse out from the pad over 0.9 s; none under reduced motion', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  const pulse = named(handle, 'crystals:pulse:core');
  const live: AssetState = { reduced: false, tier: 'high' };
  handle.update(0.1, live);
  assert.equal(pulse.visible, false, 'no focus, no pulse');
  handle.update(0.1, { ...live, focus: '7C' });
  assert.equal(pulse.visible, true);
  const r0 = pulse.parent!.scale.x;
  handle.update(0.4, { ...live, focus: '7C' });
  assert.ok(pulse.parent!.scale.x > r0, 'it grows');
  handle.update(0.5, { ...live, focus: '7C' });
  assert.equal(pulse.visible, false, 'gone after 0.9 s');
  handle.update(0.1, { ...rest, focus: '0A' });
  assert.equal(pulse.visible, false, 'reduced motion: no pulse');
  handle.dispose();
});

test('the look report: family M04, its glass passes as drawn, and the lit edge in crystal.edge as the peak', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  handle.update(0, rest);
  const report = (handle.group.userData.probe as () => { look: LookReport })().look;
  assert.equal(report.family, 'M04');
  assert.equal(report.peak.colour, 'crystalEdge');
  const glass = report.passes.filter((each) => each.name === 'crystals:back' || each.name === 'crystals:front');
  assert.equal(glass.length, 2);
  assert.ok(glass.every((each) => each.depthWrite === false));
  handle.dispose();
});

test('the factory reports which tiles are lit, from the props or the scene nodes', () => {
  const handle = createClusterCartouche({ theme: 'dark', cartouches: tiles, lit: LIT }, look);
  const mesh = handle.pick![0]!;
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.deepEqual([...mesh.userData.lit].sort(), [...LIT].sort());
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: { '0A': { status: 1, live: 0 } } });
  assert.deepEqual(mesh.userData.lit, ['0A']);
  handle.dispose();
});

test('the meta prototype builds the tiles lit where its scene state marks the cluster implemented', () => {
  const ctx = metaContext(mock as never);
  const nodes = ctx.sceneNodes('mock', 'dim', '');
  const expected = ctx.data.clusters.filter((c) => nodes[c.id]?.status === 1).map((c) => c.id);
  assert.deepEqual(cartoucheProps(ctx).lit, expected);
  assert.equal(expected.length, 19);
});

test('recolour 2 (owner request 2026-12-07): an unlit crystal draws in its own roles, a saturated edge on a darker, more tinted glass; a lit one is unchanged', () => {
  const handle = createClusterCartouche({ theme: 'light', cartouches: tiles, lit: LIT }, look);
  const hex = (c: THREE.Color) => `#${c.getHexString().toUpperCase()}`;
  const lineColour = (name: string) => hex((named(handle, name).material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color);
  assert.equal(lineColour('crystals:edges-unlit:core'), '#6234E6', 'crystal.edgeUnlitVivid');
  assert.equal(lineColour('crystals:edges:core'), '#C9B6FF', 'the lit edge stays crystal.edge');
  for (const name of ['crystals:back', 'crystals:front']) {
    const u = (named(handle, name).material as THREE.ShaderMaterial).uniforms;
    assert.deepEqual([hex(u.uInterior!.value), hex(u.uTint!.value)], ['#0E0820', '#3B2380'], `${name}: the lit glass is as it was`);
    assert.deepEqual([hex(u.uInteriorOff!.value), hex(u.uTintOff!.value)], ['#0A0318', '#3C14A8'], `${name}: the unlit glass, crystal.interiorUnlit and crystal.tintUnlit`);
  }
  handle.dispose();
});
