/**
 * L1.3 ambient-glow v3 (spec revision 3, D8 and D4; ticket 33) through its handle: the platform of
 * the direction frame. Expected values are D8's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createAmbientGlow } from './factory.ts';

const near = (a: number, b: number, tol = 1e-4) => Math.abs(a - b) < tol;
const build = () => createAmbientGlow({ theme: 'dark' }, look);
const faceOf = (group: THREE.Object3D) => {
  let face: THREE.Mesh | null = null;
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).geometry.getAttribute('instanceStyle')) face = o as THREE.Mesh; });
  return face as unknown as THREE.Mesh;
};

test('L1.3: the face is a ring from 0.70 to 5.1 at y −0.24, platform.face at α 0.74, translucent, writing no depth, drawn early (order −10)', () => {
  const handle = build();
  const face = faceOf(handle.group);
  assert.ok(face, 'a face');
  face.updateMatrixWorld(true);
  const pos = face.geometry.getAttribute('position'), v = new THREE.Vector3();
  const radii = new Set<number>();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(face.matrixWorld);
    assert.ok(near(v.y, -0.24), `a vertex at y ${v.y}`);
    radii.add(Math.round(Math.hypot(v.x, v.z) * 1000) / 1000);
  }
  assert.deepEqual([...radii].sort((a, b) => a - b), [0.7, 5.1], 'one band, no rings or spokes inside it');
  const m = face.material as THREE.MeshBasicMaterial;
  assert.ok(m.type === 'MeshBasicMaterial' && m.transparent && m.opacity === 0.74 && m.depthWrite === false);
  assert.equal(`#${m.color.getHexString().toUpperCase()}`, PALETTE.dark.platformFace);
  assert.equal(face.renderOrder, -10);
  handle.dispose();
});

test('L1.3: the three guide rings at 160, 280 and 360, y −0.235, 1 px α 0.1 in structure.dim; no radial line', () => {
  const handle = build();
  const seen = new Map<number, number>();
  handle.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.userData.pass === 'halo' || !mesh.geometry.getAttribute('instanceStyle')) return;
    const s = mesh.geometry.getAttribute('instanceStart'), e = mesh.geometry.getAttribute('instanceEnd'), st = mesh.geometry.getAttribute('instanceStyle');
    assert.equal(`#${((mesh.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).getHexString().toUpperCase()}`, PALETTE.dark.structureDim);
    for (let i = 0; i < s.count; i++) {
      const ra = Math.hypot(s.getX(i), s.getZ(i)) * 100, rb = Math.hypot(e.getX(i), e.getZ(i)) * 100;
      assert.ok(near(ra, rb, 1e-3), `a radial segment from ${ra} to ${rb}`);
      assert.ok(near(s.getY(i), -0.235, 1e-6) && near(st.getX(i), 1) && near(st.getY(i), 0.1));
      const r = Math.round(ra);
      seen.set(r, (seen.get(r) ?? 0) + 1);
    }
  });
  assert.deepEqual([...seen.keys()].sort((a, b) => a - b), [160, 280, 360]);
  handle.dispose();
});

test('L1.3: unlit and still: no light object, nothing on the bloom layer, nothing moves; the light scene theme (L9.7) changes only its colour', () => {
  const handle = build();
  const face = faceOf(handle.group);
  handle.group.traverse((o) => {
    assert.equal((o as THREE.Light).isLight, undefined, `${o.name} is a light`);
    assert.equal(o.layers.isEnabled(look.layers.bloom), false, o.name);
  });
  const before = JSON.stringify([(face.material as THREE.MeshBasicMaterial).opacity, (face.material as THREE.MeshBasicMaterial).color.getHex()]);
  handle.update(7, { reduced: false, tier: 'high' });
  assert.equal(JSON.stringify([(face.material as THREE.MeshBasicMaterial).opacity, (face.material as THREE.MeshBasicMaterial).color.getHex()]), before);
  handle.setTheme!('light');
  assert.equal((face.material as THREE.MeshBasicMaterial).color.getHex(), look.colour('light', 'platformFace').getHex());
  handle.setTheme!('dark');
  assert.equal(JSON.stringify([(face.material as THREE.MeshBasicMaterial).opacity, (face.material as THREE.MeshBasicMaterial).color.getHex()]), before);
  handle.dispose();
});
