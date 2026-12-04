// The need glyph factory, observed from outside: what its one instanced mesh draws, read back
// through `group.userData.formOf(id)` and `probe()`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AssetState, NodeState } from '../../contract.ts';
import { NEED_Y, SPREAD_MAX, polar } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { createNeedGlyph, type DrawnNeed, type NeedPlace } from './factory.ts';
import { FILL_S } from './form.ts';

const NEEDS: NeedPlace[] = [
  { id: 'need:a', a: 0.5, r: 150, spread: 0.02 },
  { id: 'need:b', a: 0.9, r: 180, spread: SPREAD_MAX },
  { id: 'need:c', a: 1.3, r: 120, spread: 0 },
];
const nodes = (a: 0 | 1, b: 0 | 1, c: 0 | 1): Record<string, NodeState> => ({ 'need:a': { status: a, live: 0 }, 'need:b': { status: b, live: 0 }, 'need:c': { status: c, live: 0 } });
const make = () => {
  const handle = createNeedGlyph({ theme: 'dark', needs: NEEDS }, look);
  return { handle, formOf: handle.group.userData.formOf as (id: string) => DrawnNeed };
};

test('every need draws in one instanced mesh at its layout place, NEED_Y plus its spread, which is the pick target', () => {
  const { handle, formOf } = make();
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(1, 0, 0) });
  const meshes = handle.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0]!.count, 3);
  assert.deepEqual(meshes[0]!.userData.ids, NEEDS.map((x) => x.id));
  assert.deepEqual(handle.pick, [meshes[0]]);
  for (const need of NEEDS) {
    const want = polar(need.a, need.r, NEED_Y + need.spread);
    formOf(need.id)!.at.forEach((v, i) => assert.ok(Math.abs(v - want[i]!) < 1e-6, `${need.id} axis ${i}`));
    assert.ok(formOf(need.id)!.at[1] <= NEED_Y + SPREAD_MAX + 1e-6);
  }
  handle.dispose();
});

test('filling: a need that becomes served fills over FILL_S, and drains when it no longer is', () => {
  const { handle, formOf } = make();
  const full: AssetState = { reduced: false, tier: 'high', nodes: nodes(0, 0, 0) };
  handle.update(1 / 60, full);
  assert.equal(formOf('need:a')!.fill, 0);
  const served: AssetState = { ...full, nodes: nodes(1, 0, 0) };
  handle.update(FILL_S / 2, served);
  const half = formOf('need:a')!.fill;
  assert.ok(half > 0.3 && half < 0.7, `half way: ${half}`);
  handle.update(FILL_S, served);
  assert.equal(formOf('need:a')!.fill, 1);
  assert.equal(formOf('need:b')!.fill, 0);
  handle.update(FILL_S, full);
  assert.equal(formOf('need:a')!.fill, 0);
  handle.dispose();
});

test('under reduced motion the fill is instant; hover and focus enlarge; isolating another kind dims', () => {
  const { handle, formOf } = make();
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0) });
  assert.equal(formOf('need:b')!.fill, 1);
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0), hover: 'need:a', focus: 'need:c' });
  assert.ok(formOf('need:a')!.scale > 1.2 && formOf('need:c')!.scale > 1.2 && Math.abs(formOf('need:b')!.scale - 1) < 1e-6);
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0), isolate: 'tool' });
  assert.ok(NEEDS.every((x) => formOf(x.id)!.dimmed && formOf(x.id)!.opacity < 0.5));
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0), isolate: 'need' });
  assert.ok(NEEDS.every((x) => !formOf(x.id)!.dimmed && formOf(x.id)!.opacity === 1));
  const probe = (handle.group.userData.probe as () => { count: number; needs: DrawnNeed[] })();
  assert.equal(probe.count, 3);
  assert.deepEqual(probe.needs.map((x) => x.served), [false, true, false]);
  handle.dispose();
});
