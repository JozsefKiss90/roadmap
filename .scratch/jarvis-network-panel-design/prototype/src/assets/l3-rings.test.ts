/**
 * L3.1 authority-rings, through the asset contract's handle: the voxel tile bands ticket 34 drew
 * (spec revision 3, D9). The contract test (src/contract.test.ts) covers shape, reduced motion and
 * dispose. L3.2, L3.3 and L3.4 were redrawn by ticket 33 (spec revision 3, D8); their tests are in
 * their own folders.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AssetHandle, AssetState } from '../contract.ts';
import { look } from '../look/index.ts';
import { resolveAsset } from '../registry.ts';

const WORLD = 0.01; // layout unit → world unit, as the spec's drawing scale
const HIGH: AssetState = { reduced: false, tier: 'high' };

function build(id: string, theme: 'dark' | 'light' = 'dark'): AssetHandle {
  const record = resolveAsset(id);
  assert.ok(record.factory, `${id} has a factory`);
  return record.factory({ ...record.props!, theme }, look);
}

/** Every drawn vertex in world space. */
function vertices(group: THREE.Object3D): THREE.Vector3[] {
  group.updateMatrixWorld(true);
  const out: THREE.Vector3[] = [];
  group.traverseVisible((object) => {
    const attributes = (object as THREE.Mesh).geometry?.attributes;
    if (!attributes?.position) return;
    // A fat line (redesign spec D9): `position` is the quad every segment is an instance of; the
    // line's own points are the instanced segment ends.
    const ends = attributes.instanceStart && attributes.instanceEnd ? [attributes.instanceStart, attributes.instanceEnd] : [attributes.position];
    for (const end of ends) {
      for (let i = 0; i < end.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(end as THREE.BufferAttribute, i).applyMatrix4(object.matrixWorld));
    }
  });
  return out;
}
/** How many vertices sit at each planar radius, in whole layout units. */
function radii(group: THREE.Object3D): Map<number, number> {
  const out = new Map<number, number>();
  for (const v of vertices(group)) {
    const r = Math.round(Math.hypot(v.x, v.z) / WORLD);
    out.set(r, (out.get(r) ?? 0) + 1);
  }
  return out;
}
const drawn = (group: THREE.Object3D) => {
  const list: THREE.Object3D[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).geometry) list.push(o); });
  return list;
};
const opacityOf = (group: THREE.Object3D) => {
  const m = (drawn(group)[0] as THREE.Mesh).material as THREE.Material & { uniforms?: Record<string, { value: number }> };
  return m.uniforms?.uOpacity ? m.uniforms.uOpacity.value : m.opacity;
};

test('L3.1 authority-rings (spec revision 3, D9): bands of flat violet tiles round 160, 280 and 360, in one instanced draw, on the plane, no lines', () => {
  const handle = build('l3-authority-rings');
  const meshes = drawn(handle.group);
  assert.equal(meshes.length, 1, 'one drawable: the tiles');
  const tiles = meshes[0] as THREE.InstancedMesh;
  assert.ok(tiles.isInstancedMesh && tiles.count > 1000, `instanced tiles: ${tiles.count}`);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
  const colours = new Set<string>();
  for (let i = 0; i < tiles.count; i++) {
    tiles.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const r = Math.hypot(p.x, p.z) / WORLD;
    assert.ok([160, 280, 360].some((ring) => Math.abs(r - ring) <= 7 + 1e-6), `tile at r ${r.toFixed(2)} is on a band`);
    assert.ok(p.y > 0 && p.y < 0.02 && s.y < s.x, `a flat tile just above the floor (y ${p.y})`);
    tiles.getColorAt(i, c);
    colours.add(c.getHexString());
  }
  assert.deepEqual([...colours].sort(), [look.colour('dark', 'authorityCore').getHexString(), look.colour('dark', 'authorityEdge').getHexString()].sort());
  handle.dispose();
});

test('L3.1 authority-rings: no state changes the bands [designed: 34]', () => {
  const handle = build('l3-authority-rings');
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  const rest = opacityOf(handle.group);
  handle.update(1 / 60, { reduced: true, tier: 'high', focus: 'T3' });
  assert.equal(opacityOf(handle.group), rest);
  handle.update(1 / 60, { ...HIGH, hover: 'T3', focus: 'tool:autoresearch' });
  assert.equal(opacityOf(handle.group), rest);
  handle.dispose();
});

