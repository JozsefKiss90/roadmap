/**
 * L0.2 far-starfield through its handle: the shells it draws, what each tier shows, and the
 * per-shell parallax a turning camera gives (measured as each shell's world rotation).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { createFarStarfield } from './factory.ts';

const shells = (group: THREE.Object3D) => group.children.filter((child) => (child as THREE.Points).isPoints) as THREE.Points[];

test('three point shells, about 6,000 stars, at increasing radii', () => {
  const handle = createFarStarfield({ theme: 'dark' }, look);
  const drawn = shells(handle.group);
  assert.equal(drawn.length, 3);
  const total = drawn.reduce((sum, shell) => sum + shell.geometry.attributes.position!.count, 0);
  assert.ok(total >= 5500 && total <= 6500, `${total} stars`);
  const radii = drawn.map((shell) => new THREE.Vector3().fromBufferAttribute(shell.geometry.attributes.position as THREE.BufferAttribute, 0).length());
  assert.equal(new Set(radii.map((r) => Math.round(r))).size, 3, `radii ${radii}`);
  handle.dispose();
});

test('the same seed gives the same sky, another seed another', () => {
  const first = (seed: number) => {
    const handle = createFarStarfield({ theme: 'dark', seed }, look);
    const x = shells(handle.group)[0]!.geometry.attributes.position!.getX(7);
    handle.dispose();
    return x;
  };
  assert.equal(first(3), first(3));
  assert.notEqual(first(3), first(4));
});

test('the high tier shows three shells, the low tier one', () => {
  const handle = createFarStarfield({ theme: 'dark' }, look);
  handle.update(1 / 60, { reduced: false, tier: 'high' });
  assert.equal(shells(handle.group).filter((s) => s.visible).length, 3);
  handle.update(1 / 60, { reduced: false, tier: 'low' });
  assert.equal(shells(handle.group).filter((s) => s.visible).length, 1);
  handle.dispose();
});

/** What the renderer does per drawn object: onBeforeRender with the camera, then reads matrixWorld. */
function draw(handle: ReturnType<typeof createFarStarfield>, camera: THREE.Camera) {
  handle.group.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const renderer = { getPixelRatio: () => 1 } as unknown as THREE.WebGLRenderer;
  for (const shell of shells(handle.group)) shell.onBeforeRender(renderer, new THREE.Scene(), camera, shell.geometry, shell.material as THREE.Material, null as unknown as THREE.Group);
  return shells(handle.group).map((shell) => shell.getWorldQuaternion(new THREE.Quaternion()));
}

test('as the camera turns, the shells turn by different amounts, so they slide against each other', () => {
  const handle = createFarStarfield({ theme: 'dark' }, look);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 10, 13);
  camera.lookAt(0, 0, 0);
  const before = draw(handle, camera);
  camera.position.set(13, 10, 0);
  camera.lookAt(0, 0, 0);
  const after = draw(handle, camera);
  const turned = before.map((q, i) => q.angleTo(after[i]!));
  // every pair of shells turned by a different angle
  for (let i = 0; i < turned.length; i += 1) for (let j = i + 1; j < turned.length; j += 1) assert.ok(Math.abs(turned[i]! - turned[j]!) > 0.05, `shells ${i} and ${j}: ${turned}`);
  handle.dispose();
});

test('under reduced motion the twinkle stops; without it the stars twinkle', () => {
  const handle = createFarStarfield({ theme: 'dark' }, look);
  const uniforms = (shells(handle.group)[0]!.material as THREE.ShaderMaterial).uniforms;
  handle.update(0.5, { reduced: false, tier: 'high' });
  const t = uniforms.uTime!.value;
  handle.update(0.5, { reduced: false, tier: 'high' });
  assert.notEqual(uniforms.uTime!.value, t);
  handle.update(0.5, { reduced: true, tier: 'high' });
  assert.equal(uniforms.uTwinkle!.value, 0);
  handle.dispose();
});
