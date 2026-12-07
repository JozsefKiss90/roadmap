/** L0.1 void-backdrop v3 (spec revision 3, D8; ticket 33) through its handle: one background sphere, one draw, never blooming. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createVoidBackdrop } from './factory.ts';

const meshes = (group: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
};

test('L0.1: one inverted sphere of radius 90, no depth test or write, drawn first (order −1000), never on the bloom layer', () => {
  const handle = createVoidBackdrop({ theme: 'dark' }, look);
  const all = meshes(handle.group);
  assert.equal(all.length, 1, 'one drawable, so one draw call');
  const [sphere] = all as [THREE.Mesh];
  const m = sphere.material as THREE.ShaderMaterial;
  assert.ok(sphere.geometry instanceof THREE.SphereGeometry && sphere.geometry.parameters.radius === 90);
  assert.ok(m.side === THREE.BackSide && m.depthTest === false && m.depthWrite === false && m.transparent === false);
  assert.equal(sphere.renderOrder, -1000);
  assert.equal(sphere.layers.isEnabled(look.layers.bloom), false);
  handle.dispose();
});

test('L0.1: paints space.void, with the grid lines from space.gridFar to space.gridNear; in the light scene theme (L9.7) the light palette\'s paper and grid', () => {
  const handle = createVoidBackdrop({ theme: 'dark' }, look);
  const u = (meshes(handle.group)[0]!.material as THREE.ShaderMaterial).uniforms;
  const hex = (name: string) => `#${(u[name]!.value as THREE.Color).getHexString().toUpperCase()}`;
  const before = [hex('uVoid'), hex('uFar'), hex('uNear')];
  assert.deepEqual(before, [PALETTE.dark.spaceVoid, PALETTE.dark.spaceGridFar, PALETTE.dark.spaceGridNear]);
  handle.setTheme!('light');
  assert.deepEqual([hex('uVoid'), hex('uFar'), hex('uNear')], [PALETTE.light.spaceVoid, PALETTE.light.spaceGridFar, PALETTE.light.spaceGridNear]);
  handle.setTheme!('dark');
  assert.deepEqual([hex('uVoid'), hex('uFar'), hex('uNear')], before);
  handle.dispose();
});

test('L0.1: still at rest: nothing changes over time, under reduced motion or not, on either tier', () => {
  const handle = createVoidBackdrop({ theme: 'dark' }, look);
  const u = (meshes(handle.group)[0]!.material as THREE.ShaderMaterial).uniforms;
  const snap = () => JSON.stringify(Object.entries(u).map(([k, v]) => [k, (v.value as THREE.Color).isColor ? (v.value as THREE.Color).getHex() : v.value]));
  handle.update(0.1, { reduced: false, tier: 'high' });
  const rest = snap();
  for (const state of [{ reduced: false, tier: 'high' }, { reduced: true, tier: 'high' }, { reduced: false, tier: 'low' }] as const) {
    handle.update(5, state);
    assert.equal(snap(), rest, JSON.stringify(state));
  }
  handle.dispose();
});
