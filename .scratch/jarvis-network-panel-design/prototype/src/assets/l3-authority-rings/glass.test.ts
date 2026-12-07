/**
 * L3.1 authority-rings v4 (the owner's request of 2026-12-07: "glass-like and slightly transparent ... a
 * slight glow effect similar to that of the outer halo rings"): the tiles take the kit's glass finish and
 * glow as the lit dial does (L2.3), a partial bloom member at bloomEmission.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import own from '../../look/assets/l3-authority-rings.ts';
import { createAuthorityRings } from './factory.ts';

test('v4: the tiles are glass (see-through faces, bright edges, no depth write) and glow, each in its own colour at bloomEmission', () => {
  const handle = createAuthorityRings({ theme: 'dark', wedges: [{ id: 'T0', a0: 0.4 }, { id: 'T1', a0: 2.0 }] }, look);
  const mesh = handle.group.children[0] as THREE.InstancedMesh;
  const material = mesh.material as THREE.MeshBasicMaterial;
  assert.ok(material.transparent && material.depthWrite === false);
  assert.deepEqual(material.userData.glass, { body: 0.34, edge: 0.85, edgePx: 0.9, edgeLift: 0.15, sheen: 0.6 }); // toned to keep the bands under the lit dial (AC-8)
  assert.ok(mesh.layers.isEnabled(look.layers.bloom) && mesh.layers.isEnabled(look.layers.base));
  const screen = mesh.instanceColor!;
  (mesh.userData.bloomSource as (on: boolean) => void)(true);
  const source = mesh.instanceColor!;
  assert.notEqual(source, screen);
  for (let i = 0; i < 6; i += 1) assert.ok(Math.abs(source.getY(i) - screen.getY(i) * own.params.bloomEmission.value) < 1e-6);
  (mesh.userData.bloomSource as (on: boolean) => void)(false);
  assert.equal(mesh.instanceColor, screen);
  // a theme change refreshes the source colours with the screen's
  handle.setTheme!('light');
  (mesh.userData.bloomSource as (on: boolean) => void)(true);
  assert.ok(Math.abs(mesh.instanceColor!.getZ(0) - screen.getZ(0) * own.params.bloomEmission.value) < 1e-6);
  (mesh.userData.bloomSource as (on: boolean) => void)(false);
  handle.dispose();
});
