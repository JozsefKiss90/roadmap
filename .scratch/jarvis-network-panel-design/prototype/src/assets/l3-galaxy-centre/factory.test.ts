/**
 * L3.4 galaxy-centre v2 (spec revision 3, D8 and ruling R3; ticket 33) through its handle: the
 * translucent voxel step pyramid, and the mount point kept beside it. Expected values are D8's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createGalaxyCentre, MOUNT_NAME } from './factory.ts';

const near = (a: number, b: number, tol = 1e-4) => Math.abs(a - b) < tol;
const build = () => createGalaxyCentre({ theme: 'dark' }, look);
const instanced = (group: THREE.Object3D) => {
  const out: THREE.InstancedMesh[] = [];
  group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) out.push(o as THREE.InstancedMesh); });
  return out;
};

test('L3.4: one instanced set of 35 shaded cubes, layers of 5 × 5, 3 × 3 and 1 × 1 on a 0.07 pitch, drawn 0.96 of it, centred on the origin', () => {
  const handle = build();
  const sets = instanced(handle.group);
  assert.equal(sets.length, 1);
  const mesh = sets[0]!;
  assert.equal(mesh.count, 35);
  assert.ok(mesh.geometry instanceof THREE.BoxGeometry && mesh.geometry.getAttribute('color'), 'the kit\'s shaded cube');
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const byLevel = new Map<number, THREE.Vector3[]>();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    assert.ok(near(s.x, 0.0672) && near(s.y, 0.0672) && near(s.z, 0.0672), `cube ${i} size ${s.x}`);
    const level = Math.round(p.y / 0.07 - 0.5);
    assert.ok(near(p.y, 0.07 * (level + 0.5)), `cube ${i} at y ${p.y}`);
    byLevel.set(level, [...(byLevel.get(level) ?? []), p.clone()]);
  }
  assert.deepEqual([0, 1, 2].map((l) => byLevel.get(l)?.length), [25, 9, 1]);
  for (const [level, cubes] of byLevel) {
    const n = [5, 3, 1][level]!;
    const xs = [...new Set(cubes.map((c) => Math.round(c.x / 0.035)))].sort((a, b) => a - b);
    assert.equal(xs.length, n, `level ${level}: ${n} columns`);
    assert.ok(near(cubes.reduce((sum, c) => sum + c.x, 0), 0) && near(cubes.reduce((sum, c) => sum + c.z, 0), 0), `level ${level} centred`);
  }
  handle.dispose();
});

test('L3.4: the faces are crystal.tint at α 0.55, translucent, writing no depth', () => {
  const handle = build();
  const mesh = instanced(handle.group)[0]!;
  const material = mesh.material as THREE.MeshBasicMaterial;
  assert.ok(material.transparent && material.opacity === 0.55 && material.depthWrite === false);
  const c = new THREE.Color();
  for (let i = 0; i < mesh.count; i++) assert.equal(`#${mesh.getColorAt(i, c).getHexString().toUpperCase()}`, PALETTE.dark.crystalTint);
  handle.dispose();
});

test('L3.4: every cube has its 12 outline edges in crystal.edge, α 0.45 below and 0.95 at the top', () => {
  const handle = build();
  const alphas: number[] = [];
  let colour = '';
  handle.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.userData.pass === 'halo' || !mesh.geometry.getAttribute('instanceStyle')) return;
    const style = mesh.geometry.getAttribute('instanceStyle');
    for (let i = 0; i < style.count; i++) alphas.push(style.getY(i));
    colour = `#${((mesh.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).getHexString().toUpperCase()}`;
  });
  assert.equal(alphas.length, 35 * 12);
  assert.equal(alphas.filter((a) => near(a, 0.95)).length, 12, 'the top cube only');
  assert.equal(alphas.filter((a) => near(a, 0.45)).length, 34 * 12);
  assert.equal(colour, PALETTE.dark.crystalEdge);
  handle.dispose();
});

test('L3.4: the pyramid stays inside the centre; the mount point stays, empty, at the origin; nothing picks, nothing blooms', () => {
  const handle = build();
  const mount = handle.group.getObjectByName(MOUNT_NAME)!;
  assert.ok(mount, 'the mount point');
  assert.equal(mount.children.length, 0);
  assert.equal(mount.userData.reservedRadius, CENTRE_RADIUS_WORLD);
  assert.deepEqual(mount.getWorldPosition(new THREE.Vector3()).toArray(), [0, 0, 0]);
  assert.ok(!handle.pick || handle.pick.length === 0);
  const box = new THREE.Box3().setFromObject(instanced(handle.group)[0]!);
  assert.ok(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) < CENTRE_RADIUS_WORLD / 2, 'well inside the centre');
  handle.group.traverse((o) => assert.equal(o.layers.isEnabled(look.layers.bloom), false, o.name));
  handle.dispose();
});
