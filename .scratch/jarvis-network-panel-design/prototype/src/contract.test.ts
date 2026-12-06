/**
 * The asset contract, held against every factory in the registry, in plain Node (no renderer).
 * A new asset is covered as soon as its registry row has a factory.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkHandle, disposables, motionSignature } from './contract.ts';
import type { AssetHandle, AssetState } from './contract.ts';
import { look } from './look/index.ts';
import { builtAssets } from './registry.ts';
import type { AssetRecord } from './registry.ts';

const HIGH: AssetState = { reduced: false, tier: 'high' };

function build(record: AssetRecord, stateIndex = 0): AssetHandle {
  const preview = record.states[stateIndex]!;
  return record.factory!({ ...record.props!, ...preview.props, theme: preview.theme ?? record.props!.theme }, look);
}

test('checkHandle names what a handle lacks', () => {
  assert.deepEqual(checkHandle(null), ['the factory returned no object']);
  assert.deepEqual(checkHandle({ group: new THREE.Object3D(), update: () => {}, dispose: 1 }), ['group is not a THREE.Group', 'dispose is not a function']);
  assert.deepEqual(checkHandle({ group: new THREE.Group(), update: () => {}, dispose: () => {}, pick: [{}] }), ['pick holds something that is not an Object3D']);
  assert.deepEqual(checkHandle({ group: new THREE.Group(), update: (_dt: number, _s: AssetState) => {}, dispose: () => {}, setTheme: () => {} }), []);
});

test('motionSignature sees a moved object and a changed uniform', () => {
  const material = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } } });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  const group = new THREE.Group().add(mesh);
  const before = motionSignature(group);
  material.uniforms.uTime!.value = 1;
  assert.notEqual(motionSignature(group), before);
  material.uniforms.uTime!.value = 0;
  assert.equal(motionSignature(group), before);
  mesh.position.x = 1;
  assert.notEqual(motionSignature(group), before);
});

for (const record of builtAssets()) {
  test(`${record.id}: the factory honours the contract in every state`, () => {
    record.states.forEach((_, i) => {
      const handle = build(record, i);
      assert.deepEqual(checkHandle(handle), [], `state ${record.states[i]!.name}`);
      handle.setTheme?.('light');
      handle.setTheme?.('dark');
      handle.update(1 / 60, HIGH);
      handle.update(1 / 60, { reduced: false, tier: 'low' });
      handle.dispose();
    });
  });

  test(`${record.id}: under reduced motion, update changes nothing over time`, () => {
    for (const tier of ['high', 'low'] as const) {
      const handle = build(record);
      handle.update(1 / 60, { reduced: true, tier });
      const still = motionSignature(handle.group);
      for (let frame = 0; frame < 120; frame += 1) handle.update(1 / 60, { reduced: true, tier });
      assert.equal(motionSignature(handle.group), still, `tier ${tier}`);
      handle.dispose();
    }
  });

  if (record.animated) {
    test(`${record.id}: without reduced motion, it does move (so the reduced check measures something)`, () => {
      const handle = build(record);
      // in its first preview state, as its page opens: a relation drawn only under a focus moves only there (ticket 38)
      const state: AssetState = { ...HIGH, ...record.states[0]!.state };
      handle.update(1 / 60, state);
      const first = motionSignature(handle.group);
      for (let frame = 0; frame < 120; frame += 1) handle.update(1 / 60, state);
      assert.notEqual(motionSignature(handle.group), first);
      handle.dispose();
    });
  }

  test(`${record.id}: dispose frees every geometry, material and texture it made`, () => {
    const handle = build(record);
    const owned = disposables(handle.group, Object.values(look.textures));
    assert.ok(owned.length > 0 || record.budget?.calls === 0, 'an asset that draws owns something to free');
    const freed = new Set<string>();
    for (const each of owned) each.addEventListener('dispose', () => freed.add(each.uuid));
    handle.dispose();
    assert.deepEqual(owned.filter((each) => !freed.has(each.uuid)).map((each) => each.uuid), []);
  });
}
