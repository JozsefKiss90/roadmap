// L4.1 cluster-cartouche: which cluster is lit, how each tile reads a frame's state, where the tiles sit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import * as THREE from 'three';
import { clusterCartouches, galaxyLayout, type MockData } from '../../layout/index.ts';
import { inRange, look } from '../../look/index.ts';
import type { LookReport } from '../../look/index.ts';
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
  // v3 (the redesign, spec D1 and D7): one instanced geometry drawn twice, the front pass and the
  // back-face pass of the same instances; the pick is still the front mesh alone
  assert.equal(meshes.length, 2);
  const mesh = meshes[0]!, back = meshes[1]!;
  assert.equal(mesh.count, 57);
  assert.deepEqual(handle.pick, [mesh]);
  assert.equal(back.userData.pass, 'back');
  assert.equal(back.geometry, mesh.geometry, 'the back pass draws the gem\'s own geometry');
  assert.equal(back.instanceMatrix, mesh.instanceMatrix, 'and its own instances');
  assert.equal(back.count, mesh.count);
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

test('v3 (the redesign, spec D7): the gem is translucent obsidian in two passes, faceted, its edges alone bloom, and it reports so', () => {
  const cartouches = clusterCartouches(data, galaxyLayout(data));
  const handle = createClusterCartouche({ theme: 'dark', cartouches }, look);
  const mesh = handle.pick![0]! as THREE.InstancedMesh;
  const back = handle.group.children.find((o) => o.userData.pass === 'back') as THREE.InstancedMesh;
  const material = mesh.material as THREE.ShaderMaterial, backMaterial = back.material as THREE.ShaderMaterial;
  // front: the near facets, translucent, writing depth, drawn after the back pass
  assert.deepEqual([material.transparent, material.depthWrite, material.depthTest, material.side], [true, true, true, THREE.FrontSide]);
  // back: the far facets, no depth write, at the gem's own order
  assert.deepEqual([backMaterial.transparent, backMaterial.depthWrite, backMaterial.depthTest, backMaterial.side], [true, false, true, THREE.BackSide]);
  assert.equal(mesh.renderOrder, back.renderOrder + 1);
  for (const each of [material, backMaterial]) {
    assert.equal(each.blending, THREE.NormalBlending);
    assert.equal(each.premultipliedAlpha, true);
    assert.equal(each.toneMapped, false);
  }
  assert.notEqual(material, backMaterial, 'the back pass has a material of its own');
  assert.equal(material.uniforms.uDetail, backMaterial.uniforms.uDetail, 'one set of uniforms: a state reaches both passes');
  const facets = gemFacets();
  assert.equal(facets.length, 6 * GEM.sides + 1);
  assert.ok(facets.length >= 40, `${facets.length} facets`);
  assert.equal(mesh.geometry.attributes.position!.count, facets.reduce((s, f) => s + 3 * (f.pts.length - 2), 0));
  assert.ok(mesh.geometry.attributes.bary, 'facet edges come from barycentrics');
  // bloom: the front mesh is a partial member (its lit edges alone reach the bloom source); the back pass never blooms
  assert.equal(mesh.layers.isEnabled(look.layers.bloom), true);
  assert.equal(typeof mesh.userData.bloomSource, 'function');
  assert.equal(back.layers.isEnabled(look.layers.bloom), false);
  (mesh.userData.bloomSource as (on: boolean) => void)(true);
  assert.equal(material.uniforms.uBloomOnly!.value, 1);
  (mesh.userData.bloomSource as (on: boolean) => void)(false);
  assert.equal(material.uniforms.uBloomOnly!.value, 0);
  const probe = (handle.group.userData.probe as () => { gem: { opaque: boolean; facets: number; bloom: boolean; height: number }; look: LookReport })();
  assert.deepEqual([probe.gem.opaque, probe.gem.bloom], [false, true]);
  assert.ok(probe.gem.facets >= 40 * 1);
  assert.ok(Math.abs(probe.gem.height - GEM.height) < 1e-6);
  // the look report: family M04, the two passes as measured, the edge as the peak
  const report = probe.look;
  assert.equal(report.family, 'M04');
  assert.deepEqual(report.passes.map((each) => [each.name, each.role, each.side, each.depthWrite, each.bloom, each.renderOrder]), [
    ['cluster-cartouches', 'host', 'front', true, 'partial', 1],
    ['cluster-cartouches:back', 'back', 'back', false, 'none', 0],
  ]);
  assert.ok(report.passes[0]!.opacity < 1 && report.passes[1]!.opacity < report.passes[0]!.opacity);
  assert.equal(report.peak.colour, 'gemEdgeTrueUnlit', 'with no cluster lit, the peak is an unlit edge');
  assert.ok(!Object.values(report.colours).includes(PALETTE.dark.gemEdge) && !Object.values(report.colours).includes(PALETTE.dark.gemGlint), 'the pale edge and the near-white glint are no longer gem colours');
  handle.dispose();
});

test('v3: the lit edge sits in its D12 range and M04\'s, at least 2.5 times an unlit edge, and every state\'s peak is reported', () => {
  const cartouches = clusterCartouches(data, galaxyLayout(data));
  const handle = createClusterCartouche({ theme: 'dark', cartouches, lit: ['7C'] }, look);
  const report = (handle.group.userData.probe as () => { look: LookReport })().look;
  const states = report.states!;
  assert.equal(report.peak.colour, 'gemEdgeTrue');
  assert.equal(report.peakIndex, states.litGemEdge!.index);
  assert.ok(look.luminance.within('litGemEdge', report.peakIndex), `lit edge index ${report.peakIndex.toFixed(3)}`);
  const scale = states.litGemEdge!.emission / look.emissive.neon;
  assert.ok(inRange(look.materials.M04.emission.edgeLit.scale, scale), `neon x ${scale}`);
  assert.ok(states.litGemEdge!.index / states.unlitGemEdge!.index >= look.materials.M04.rules.litToUnlitEdge);
  assert.ok(states.focusedMark!.index > states.litGemEdge!.index && states.hoveredGemEdge!.index > states.litGemEdge!.index && states.dimmedGemEdge!.index < states.litGemEdge!.index);
  assert.ok(Math.abs(states.dimmedGemEdge!.index / states.litGemEdge!.index - 0.3) < 1e-9, 'dim is x 0.3, as before');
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
