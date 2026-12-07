/**
 * L5.4 the legend's tier icon follows the dial it quotes (the owner's recolour, 2026-12-07): the dial
 * block in dial.lit with its dial.edge outline, the stack cube still voxel.lit (L1.4 keeps its lime).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, PALETTE } from '../../look/index.ts';
import { ICON_TIER } from './meta.ts';
import { createTierIcon } from './factory.ts';

const hex = (c: THREE.Color) => `#${c.getHexString().toUpperCase()}`;

test('the tier icon\'s dial block is dial.lit outlined in dial.edge; its stack cube stays voxel.lit', () => {
  const handle = createTierIcon({ theme: 'dark', ...ICON_TIER }, look);
  const mesh = handle.group.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
  const c = new THREE.Color();
  mesh.getColorAt(0, c);
  assert.equal(hex(c), PALETTE.dark.dialLit, 'the dial block');
  mesh.getColorAt(1, c);
  assert.equal(hex(c), PALETTE.dark.voxelLit, 'the stack cube');
  let edge: THREE.Mesh | undefined;
  handle.group.traverse((o) => { if (o.name.startsWith('tier-icon:block-outline') && o.name.endsWith(':core')) edge = o as THREE.Mesh; });
  assert.equal(hex((edge!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color), PALETTE.dark.dialEdge);
  handle.dispose();
});
