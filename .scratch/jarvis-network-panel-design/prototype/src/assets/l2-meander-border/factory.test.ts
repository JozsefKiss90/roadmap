/**
 * L2.2 spokes, the drawn colours (the owner's recolour, 2026-12-07): read back from the instanced
 * tiles. Plain tiles are spoke.base, the band crossings spoke.hot (v5), in both page themes. v5 (the owner's request
 * of 2026-12-07): glass-like and slightly transparent, with a slight glow like the lit dial's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, PALETTE } from '../../look/index.ts';
import own from '../../look/assets/l2-meander-border.ts';
import { createMeanderBorder } from './factory.ts';
import { spokeTiles } from './spokes.ts';

const hexAt = (mesh: THREE.InstancedMesh, i: number) => {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return `#${c.getHexString().toUpperCase()}`;
};

test('the spoke tiles are spoke.base, the band crossings spoke.hot, in both themes', () => {
  const tiles = spokeTiles([0.4]);
  const firstHot = tiles.findIndex((t) => t.hot);
  for (const theme of ['dark', 'light'] as const) {
    const handle = createMeanderBorder({ theme, wedges: [{ id: 'T0', a0: 0.4 }] }, look);
    const mesh = handle.group.children[0] as THREE.InstancedMesh;
    assert.equal(mesh.count, tiles.length);
    assert.equal(hexAt(mesh, 0), PALETTE[theme].spokeBase.toUpperCase(), `${theme}: the first tile, by the sphere, is plain`);
    assert.equal(hexAt(mesh, firstHot), PALETTE[theme].spokeHot.toUpperCase(), `${theme}: the first band crossing is hot`);
    handle.dispose();
  }
});

test('v5: the tiles are glass (see-through faces, bright edges, no depth write) and glow as the lit dial does, each in its own colour at bloomEmission', () => {
  const handle = createMeanderBorder({ theme: 'dark', wedges: [{ id: 'T0', a0: 0.4 }] }, look);
  const mesh = handle.group.children[0] as THREE.InstancedMesh;
  const material = mesh.material as THREE.MeshBasicMaterial;
  assert.ok(material.transparent && material.depthWrite === false);
  assert.deepEqual(material.userData.glass, { body: 0.42, edge: 0.95, edgePx: 1.1, edgeLift: 0.4, sheen: 0.6 });
  assert.ok(material.userData.glass.body < 0.6, 'slightly transparent');
  assert.ok(mesh.layers.isEnabled(look.layers.bloom) && mesh.layers.isEnabled(look.layers.base));
  const screen = mesh.instanceColor!;
  (mesh.userData.bloomSource as (on: boolean) => void)(true);
  const source = mesh.instanceColor!;
  assert.notEqual(source, screen);
  for (let i = 0; i < 6; i += 1) assert.ok(Math.abs(source.getX(i) - screen.getX(i) * own.params.bloomEmission.value) < 1e-6);
  (mesh.userData.bloomSource as (on: boolean) => void)(false);
  assert.equal(mesh.instanceColor, screen);
  handle.dispose();
});
