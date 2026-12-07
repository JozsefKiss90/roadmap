/**
 * L2.2 spokes, the drawn colours (the owner's recolour, 2026-12-07): read back from the instanced
 * tiles. Plain tiles are spoke.base, every fifth spoke.hot, in both page themes; never on the bloom layer.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, PALETTE } from '../../look/index.ts';
import { createMeanderBorder } from './factory.ts';

const hexAt = (mesh: THREE.InstancedMesh, i: number) => {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return `#${c.getHexString().toUpperCase()}`;
};

test('the spoke tiles are spoke.base, every fifth spoke.hot, in both themes, off the bloom layer', () => {
  for (const theme of ['dark', 'light'] as const) {
    const handle = createMeanderBorder({ theme, wedges: [{ id: 'T0', a0: 0.4 }] }, look);
    const mesh = handle.group.children[0] as THREE.InstancedMesh;
    assert.equal(hexAt(mesh, 0), PALETTE.dark.spokeHot, `${theme}: the first tile is hot`);
    assert.equal(hexAt(mesh, 1), PALETTE.dark.spokeBase, `${theme}: the second is plain`);
    assert.equal(hexAt(mesh, 5), PALETTE[theme].spokeHot.toUpperCase());
    assert.equal(mesh.layers.isEnabled(look.layers.bloom), false);
    handle.dispose();
  }
});
