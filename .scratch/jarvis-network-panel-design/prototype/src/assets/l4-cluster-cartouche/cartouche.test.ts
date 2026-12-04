// L4.1 cluster-cartouche: which cluster is lit, how each tile reads a frame's state, where the tiles sit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import * as THREE from 'three';
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { cartoucheFlags, litClusters, mockStatusOf } from './lit.ts';
import { createClusterCartouche } from './factory.ts';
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

test('the factory draws one instanced tile per cluster on y = 0 at its cartouche, naming its cluster', () => {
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
  assert.equal(box.min.y, 0);
  assert.equal(box.max.y, 0);
  handle.dispose();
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
