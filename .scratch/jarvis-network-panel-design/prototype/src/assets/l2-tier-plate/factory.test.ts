/**
 * L2.1 tier-plate v5 (spec revision 3, D9; ticket 34): the per-wedge pick and hover surface, through
 * the asset contract's handle. The contract test covers shape, reduced motion and dispose.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { meta } from './meta.ts';

const build = () => meta.factory({ ...meta.props }, look);
const meshes = (group: THREE.Object3D) => group.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);

test('nine wedge surfaces, the notes wedge too, and none is ever rendered', () => {
  const handle = build();
  const all = meshes(handle.group);
  assert.equal(all.length, 9);
  for (const state of [{}, { hover: 'T3' }, { focus: 'T3' }]) {
    handle.update(1 / 60, { reduced: true, tier: 'high', ...state });
    assert.ok(all.every((m) => (m.material as THREE.Material).visible === false), `nothing drawn in ${JSON.stringify(state)}`);
  }
  handle.dispose();
});

test('the surfaces stay the pick targets: eight tier meshes, each naming its tier, as v4', () => {
  const handle = build();
  assert.deepEqual(handle.pick!.map((o) => [o.name, o.userData.id]), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map((t) => [`tier-plate ${t}`, t]).sort((a, b) => {
    const order = meta.props.wedges.map((w) => w.id);
    return order.indexOf(a[1]!) - order.indexOf(b[1]!);
  }));
  handle.dispose();
});

test('a ray from above hits the hovered wedge\'s surface, though it is never rendered', () => {
  const handle = build();
  handle.group.updateMatrixWorld(true);
  const t3 = meta.props.wedges.find((w) => w.id === 'T3')!;
  const mid = (t3.a0 + t3.a1) / 2, r = 2.6;
  const ray = new THREE.Raycaster(new THREE.Vector3(r * Math.sin(mid), 5, -r * Math.cos(mid)), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObjects(handle.pick!, false)[0];
  assert.equal(hit?.object.userData.id, 'T3');
  handle.dispose();
});

test('hover and focus set the wedge\'s levels (the tier light its stack and bar follow); instant under reduced motion', () => {
  const handle = build();
  const levels = () => (handle.group.userData.state as () => Record<string, { hover: number; focus: number; light: number }>)();
  handle.update(1 / 60, { reduced: true, tier: 'high', hover: 'T3' });
  assert.equal(levels().T3!.hover, 1);
  assert.ok(levels().T3!.light > 0 && levels().T3!.light < 1);
  handle.update(1 / 60, { reduced: true, tier: 'high', focus: 'T3' });
  assert.equal(levels().T3!.light, 1);
  assert.equal(levels().T1!.light, 0);
  handle.dispose();
});
