// L4.2 constellation-arc: one faint band per cluster behind its stars, outside the reserved centre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS, CENTRE_RADIUS_WORLD, constellations, galaxyLayout, RADII, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { bandSectors } from './bands.ts';
import { createConstellationArc } from './factory.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);
const bands = bandSectors(layout.arcs, constellations(data, layout));

test('a band per cluster, inside its arc, covering its stars, clear of the centre and the cartouches', () => {
  assert.equal(bands.length, 57);
  const cons = constellations(data, layout);
  for (const b of bands) {
    const arc = layout.arcs.find((a) => a.id === b.id)!;
    assert.ok(b.a0 > arc.a0 && b.a1 < arc.a1, b.id);
    assert.ok(b.r0 > CENTRE_RADIUS && b.r1 < RADII.cellInner, b.id);
    assert.ok(b.r0 <= Math.max(cons[b.id]!.r0, CENTRE_RADIUS) && b.r1 >= Math.min(cons[b.id]!.r1, RADII.cellInner - 6), b.id);
  }
});

test('a band reaches no further in than its cluster needs, and a worked case stays out of the centre', () => {
  const [band] = bandSectors([{ id: 'X', a0: 0, a1: 0.2 }], { X: { id: 'X', a0: 0, a1: 0.2, r0: 72, r1: 300 } });
  assert.ok(band!.r0 >= 76);
  assert.ok(band!.r1 >= 300 && band!.r1 <= 310);
});

function drawn(handle: ReturnType<typeof createConstellationArc>) {
  const meshes: THREE.Mesh[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  return meshes;
}

test('the factory draws every band in one mesh, flat on y = 0, outside the reserved centre', () => {
  const handle = createConstellationArc({ theme: 'dark', bands }, look);
  const meshes = drawn(handle);
  assert.equal(meshes.length, 1);
  const pos = meshes[0]!.geometry.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    assert.equal(pos.getY(i), 0);
    assert.ok(Math.hypot(pos.getX(i), pos.getZ(i)) > CENTRE_RADIUS_WORLD);
  }
  handle.dispose();
});

test('focus brightens the focused cluster\'s band, whether the cluster or one of its stars is focused', () => {
  const handle = createConstellationArc({ theme: 'dark', bands, clusterOf: { 'tool:x': bands[3]!.id } }, look);
  const material = drawn(handle)[0]!.material as THREE.ShaderMaterial;
  handle.update(0, { reduced: true, tier: 'high' });
  assert.equal(material.uniforms.uFocus!.value, -1);
  handle.update(0, { reduced: true, tier: 'high', focus: bands[5]!.id });
  assert.equal(material.uniforms.uFocus!.value, 5);
  handle.update(0, { reduced: true, tier: 'high', focus: 'tool:x' });
  assert.equal(material.uniforms.uFocus!.value, 3);
  handle.update(0, { reduced: true, tier: 'high', focus: 'T2' });
  assert.equal(material.uniforms.uFocus!.value, -1);
  handle.dispose();
});
