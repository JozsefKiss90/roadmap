// L4.1 cluster-cartouche: which cluster is lit, how each tile reads a frame's state, where the tiles sit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import * as THREE from 'three';
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { cartoucheFlags, litClusters, mockStatusOf } from './lit.ts';
import { createClusterCartouche } from './factory.ts';
import { GEM, GEM_TOP, gemFacets, gemGeometry, gemScale } from './gem.ts';
import { S } from '../../layout/index.ts';
import { PALETTE } from '../../look/palette.ts';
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

test('the factory draws one instanced gem per cluster, its culet on y = 0 at its cartouche, naming its cluster', () => {
  const layout = galaxyLayout(data);
  const cartouches = clusterCartouches(data, layout);
  const handle = createClusterCartouche({ theme: 'dark', cartouches }, look);
  const meshes: THREE.InstancedMesh[] = [];
  handle.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) meshes.push(o as THREE.InstancedMesh); });
  assert.equal(meshes.length, 1);
  const mesh = meshes[0]!;
  assert.equal(mesh.count, 57);
  assert.deepEqual(handle.pick, [mesh]);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  cartouches.forEach((c, i) => {
    assert.equal(mesh.userData.ids[i], c.id);
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    assert.equal(p.y, 0);
    assert.ok(Math.abs(p.x - c.world[0]) < 1e-6 && Math.abs(p.z - c.world[2]) < 1e-6, c.id); // instance matrices are float32
  });
  const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute);
  assert.equal(box.min.y, 0, 'the culet touches the plane');
  assert.ok(Math.abs(box.max.y - GEM.height) < 1e-6, 'the table is the top');
  handle.dispose();
});

test('v2 (owner, ticket 19): the gem is opaque, faceted, off the bloom layer, and reports so', () => {
  const cartouches = clusterCartouches(data, galaxyLayout(data));
  const handle = createClusterCartouche({ theme: 'dark', cartouches }, look);
  const mesh = handle.pick![0]! as THREE.InstancedMesh;
  const material = mesh.material as THREE.ShaderMaterial;
  assert.equal(material.transparent, false);
  assert.equal(material.depthWrite, true);
  assert.equal(material.blending, THREE.NormalBlending);
  const facets = gemFacets();
  assert.equal(facets.length, 6 * GEM.sides + 1);
  assert.ok(facets.length >= 40, `${facets.length} facets`);
  assert.equal(mesh.geometry.attributes.position!.count, facets.reduce((s, f) => s + 3 * (f.pts.length - 2), 0));
  assert.ok(mesh.geometry.attributes.bary, 'facet edges come from barycentrics');
  assert.equal(mesh.layers.isEnabled(look.layers.bloom), false);
  const probe = (handle.group.userData.probe as () => { gem: { opaque: boolean; facets: number; bloom: boolean } })().gem;
  assert.deepEqual([probe.opaque, probe.bloom], [true, false]);
  assert.ok(probe.facets >= 40 * 1);
  handle.dispose();
});

test('every facet faces out of the gem: the cut is closed and convex', () => {
  const g = gemGeometry();
  const pos = g.attributes.position!, nor = g.attributes.normal!;
  const centre = new THREE.Vector3(0, 0.35, 0), a = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    a.fromBufferAttribute(pos as THREE.BufferAttribute, i).sub(centre);
    n.fromBufferAttribute(nor as THREE.BufferAttribute, i);
    assert.ok(a.dot(n) > 0, `vertex ${i}`);
  }
  g.dispose();
});

test('each gem fits inside its cartouche slot, its long axis along the arc, and stays low', () => {
  for (const c of clusterCartouches(data, galaxyLayout(data))) {
    const [sx, sy, sz] = gemScale(c);
    const w = (c.a1 - c.a0) * c.r * S, d = (c.r1 - c.r0) * S;
    assert.ok(sx <= w * 0.8 + 1e-9 && sz <= d * 0.8 + 1e-9, c.id);
    assert.ok(sx >= sz, `${c.id}: the oval runs along the arc`);
    assert.ok(sy * GEM.height <= GEM_TOP + 1e-12 && GEM_TOP <= 0.15, `${c.id}: ${(sy * GEM.height).toFixed(3)} tall`);
  }
});

test('the gem colours are in both themes, and the lit rose stands apart from the green stars and the gold tiers', () => {
  for (const theme of ['dark', 'light'] as const) {
    const p = PALETTE[theme];
    for (const key of ['gemRose', 'gemDeep', 'gemGarnet', 'gemGarnetDeep', 'gemEdge', 'gemGlint', 'gemFire'] as const) assert.match(p[key], /^#[0-9A-F]{6}$/i, `${theme} ${key}`);
    const hue = (hex: string) => { const hsl = { h: 0, s: 0, l: 0 }; new THREE.Color(hex).getHSL(hsl); return hsl; };
    const rose = hue(p.gemRose);
    assert.ok(rose.h > 0.88 || rose.h < 0.02, `${theme}: rose to magenta (h ${rose.h.toFixed(3)})`);
    assert.ok(rose.s > 0.7, `${theme}: saturated (${rose.s.toFixed(2)})`);
    for (const other of [p.toolGreenEdge, p.tierGoldEdge]) {
      const d = Math.abs(rose.h - hue(other).h);
      assert.ok(Math.min(d, 1 - d) > 0.15, `${theme}: ${p.gemRose} against ${other}`);
    }
  }
});

test('the factory reports which tiles are lit, from the props or the scene nodes', () => {
  const layout = galaxyLayout(data);
  const cartouches = clusterCartouches(data, layout);
  const lit = litClusters(data, mockStatusOf(data));
  const handle = createClusterCartouche({ theme: 'dark', cartouches, lit }, look);
  const mesh = handle.pick![0]!;
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.deepEqual([...mesh.userData.lit].sort(), [...lit].sort());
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
