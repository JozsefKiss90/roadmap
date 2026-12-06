/**
 * L0.4 shooting-star v3, the signal packet (spec revision 3, D8; ticket 33), through its handle: a
 * lime voxel gliding along a ground-grid line every 20 to 40 s, high tier only, none under reduced
 * motion. Expected values are D8's and the ground grid's (L0.1: the plane y = −9, cell 1.6).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { EffectsTier } from '../../contract.ts';
import { look } from '../../look/index.ts';
import { PALETTE } from '../../look/palette.ts';
import { createShootingStar } from './factory.ts';
import type { ShootingStarProps } from './factory.ts';

const STEP = 1 / 30;
const packetOf = (group: THREE.Object3D) => {
  let found: THREE.InstancedMesh | null = null;
  group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) found = o as THREE.InstancedMesh; });
  return found as unknown as THREE.InstancedMesh;
};
const where = (mesh: THREE.InstancedMesh) => {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  mesh.updateMatrixWorld(true);
  mesh.getMatrixAt(0, m);
  m.premultiply(mesh.matrixWorld).decompose(p, q, s);
  return { p, size: s.x };
};

/** Runs the handle for `seconds`; the start times of glides, and every place the packet was seen. */
function run(props: Partial<ShootingStarProps>, seconds: number, reduced = false, tier: EffectsTier = 'high') {
  const handle = createShootingStar({ theme: 'dark', ...props }, look);
  const mesh = packetOf(handle.group);
  const starts: number[] = [], seen: { p: THREE.Vector3; size: number }[] = [];
  let was = false;
  for (let t = 0; t < seconds; t += STEP) {
    handle.update(STEP, { reduced, tier });
    const shown = mesh.visible && (mesh.material as THREE.MeshBasicMaterial).opacity > 0;
    if (shown && !was) starts.push(t);
    if (shown) seen.push(where(mesh));
    was = shown;
  }
  handle.dispose();
  return { starts, seen };
}

test('one kit voxel, lime (voxel.lit), translucent, never on the bloom layer', () => {
  const handle = createShootingStar({ theme: 'dark' }, look);
  const mesh = packetOf(handle.group);
  assert.equal(mesh.count, 1);
  const c = mesh.getColorAt(0, new THREE.Color());
  assert.equal(`#${c.getHexString().toUpperCase()}`, PALETTE.dark.voxelLit);
  assert.ok((mesh.material as THREE.Material).transparent);
  handle.group.traverse((o) => assert.equal(o.layers.isEnabled(look.layers.bloom), false, o.name));
  handle.dispose();
});

test('a glide starts every 20 to 40 seconds, at random', () => {
  for (const seed of [1, 2, 3]) {
    const { starts } = run({ seed }, 400);
    assert.ok(starts.length >= 9, `seed ${seed}: ${starts.length} glides in 400 s`);
    const gaps = [starts[0]!, ...starts.slice(1).map((t, i) => t - starts[i]!)];
    for (const gap of gaps) assert.ok(gap >= 20 - 2 * STEP && gap <= 40 + 2 * STEP, `seed ${seed}: gap ${gap.toFixed(2)} s`);
    assert.ok(new Set(gaps.map((x) => Math.round(x))).size > 2, `seed ${seed}: the gaps vary`);
  }
});

test('the packet is always on a line of the ground grid: resting on the plane y = −9, its centre on z = −1.6 k, behind the disc', () => {
  const { seen } = run({ seed: 5 }, 200);
  assert.ok(seen.length > 100, `${seen.length} frames seen`);
  for (const { p, size } of seen) {
    assert.ok(Math.abs(p.y - (-9 + size / 2)) < 1e-6, `y ${p.y}`);
    const k = -p.z / 1.6;
    assert.ok(Math.abs(k - Math.round(k)) < 1e-6 && Math.round(k) >= 13 && Math.round(k) <= 16, `z ${p.z}`);
    assert.ok(Math.abs(p.x) <= 8 + 1e-6, `x ${p.x}`);
  }
  const xs = seen.map((s) => s.p.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 8, 'it glides along the line');
});

test('forced (the asset page), a packet shows at once, one glide after another', () => {
  const handle = createShootingStar({ theme: 'dark', forced: true }, look);
  const mesh = packetOf(handle.group);
  for (let t = 0; t < 14; t += STEP) {
    handle.update(STEP, { reduced: false, tier: 'high' });
    assert.ok(mesh.visible, `hidden at ${t.toFixed(2)} s`);
  }
  assert.ok(handle.group.userData.flight >= 2, `${handle.group.userData.flight} glides in 14 s`);
  handle.dispose();
});

test('none under reduced motion, and none on the low tier, even forced', () => {
  assert.deepEqual(run({ seed: 1 }, 200, true).starts, []);
  assert.deepEqual(run({ forced: true }, 10, true).starts, []);
  assert.deepEqual(run({ seed: 1 }, 200, false, 'low').starts, []);
  assert.deepEqual(run({ forced: true }, 10, false, 'low').starts, []);
});
