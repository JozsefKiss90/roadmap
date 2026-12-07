/**
 * L2.3 the block dial, its drawn colours and its bloom (the owner's recolour, 2026-12-07), read back
 * from the instanced blocks: lit blocks dial.lit, unlit dial.off, the last lit outlined in dial.edge;
 * the blocks on the bloom layer, where only the lit ones feed the bloom source.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look, PALETTE } from '../../look/index.ts';
import { meta } from './meta.ts';
import { createSigilRing, type SigilRingProps } from './factory.ts';

const make = (theme: 'dark' | 'light' = 'dark') => createSigilRing({ ...(meta.props as SigilRingProps), theme }, look);
const blocksOf = (group: THREE.Group) => group.children.find((o) => o.name === 'sigil-ring:dial-blocks') as THREE.InstancedMesh;
const hexAt = (mesh: THREE.InstancedMesh, i: number) => {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return `#${c.getHexString().toUpperCase()}`;
};
const litIndices = (group: THREE.Group) => {
  const bars = (group.userData.state as () => { bars: Record<string, { blocks: number; lit: number }> })().bars;
  const lit: number[] = [], off: number[] = [];
  let i = 0;
  for (const bar of Object.values(bars)) for (let k = 0; k < bar.blocks; k += 1, i += 1) (k < bar.lit ? lit : off).push(i);
  return { lit, off };
};

test('lit blocks are dial.lit, unlit dial.off, in both themes', () => {
  for (const theme of ['dark', 'light'] as const) {
    const handle = make(theme);
    const mesh = blocksOf(handle.group), { lit, off } = litIndices(handle.group);
    assert.ok(lit.length > 0 && off.length > 0);
    assert.equal(hexAt(mesh, lit[0]!), PALETTE.dark.dialLit, theme);
    assert.equal(hexAt(mesh, off[0]!), PALETTE.dark.dialOff, theme);
    handle.dispose();
  }
});

test('the blocks are on the bloom layer; in the bloom source only the lit blocks draw, brighter, and the screen colours come back after', () => {
  const handle = make();
  const mesh = blocksOf(handle.group), { lit, off } = litIndices(handle.group);
  assert.equal(mesh.layers.isEnabled(look.layers.bloom), true);
  const source = mesh.userData.bloomSource as (on: boolean) => void;
  const screen = mesh.instanceColor;
  source(true);
  const c = new THREE.Color();
  mesh.getColorAt(off[0]!, c);
  assert.deepEqual([c.r, c.g, c.b], [0, 0, 0], 'an unlit block does not feed the bloom');
  mesh.getColorAt(lit[0]!, c);
  const want = look.colour('dark', 'dialLit');
  assert.ok(c.b > want.b && Math.abs(c.r / c.b - want.r / want.b) < 1e-6, 'a lit block feeds it brighter, at its own hue');
  source(false);
  assert.equal(mesh.instanceColor, screen);
  assert.equal(hexAt(mesh, lit[0]!), PALETTE.dark.dialLit);
  handle.dispose();
});

test('the last lit block\'s outline is dial.edge', () => {
  const handle = make();
  let core: THREE.Mesh | undefined;
  handle.group.traverse((o) => { if (o.name.startsWith('sigil-ring:outline') && o.name.endsWith(':core')) core = o as THREE.Mesh; });
  assert.ok(core, 'the outline line exists');
  const colour = (core!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(`#${colour.getHexString().toUpperCase()}`, PALETTE.dark.dialEdge);
  handle.dispose();
});
