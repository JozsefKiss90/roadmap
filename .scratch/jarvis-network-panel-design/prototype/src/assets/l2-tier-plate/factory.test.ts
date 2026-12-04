/** L2.1 tier-plate v2 (ticket 19, the owner's call): no surface, only a gold outline; still the tier's pick target. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { meta } from './meta.ts';

test('every plate is transparent and writes no depth, so nothing behind it is hidden', () => {
  const handle = meta.factory(meta.props, look);
  const materials: THREE.ShaderMaterial[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) materials.push((o as THREE.Mesh).material as THREE.ShaderMaterial); });
  assert.equal(materials.length, 9);
  for (const m of materials) {
    assert.equal(m.transparent, true, m.name);
    assert.equal(m.depthWrite, false, m.name);
  }
  assert.deepEqual((handle.group.userData.probe as () => { surface: unknown })().surface, { transparent: true, depthWrite: false });
  handle.dispose();
});

test('the outline is gold (papyrus-gold on the notes wedge), brightening toward the hot gold, in both themes', () => {
  const handle = meta.factory(meta.props, look);
  for (const theme of ['dark', 'light'] as const) {
    handle.setTheme?.(theme);
    handle.group.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
      const notes = o.userData.id === 'notes';
      assert.equal(u.uEdge!.value.getHexString(), look.colour(theme, notes ? 'tierGoldNotes' : 'tierGoldEdge').getHexString(), `${theme} ${o.name}`);
      assert.equal(u.uHot!.value.getHexString(), look.colour(theme, 'tierGoldHot').getHexString(), `${theme} ${o.name}`);
    });
  }
  handle.dispose();
});

test('the plates stay pick targets: eight tier meshes, each naming its tier', () => {
  const handle = meta.factory(meta.props, look);
  assert.deepEqual(handle.pick?.map((m) => m.userData.id), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
  handle.dispose();
});
