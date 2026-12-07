// The need glyph factory, observed from outside: what its one line object draws, read back
// through `group.userData.formOf(id)` and `probe()`, and its pick target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AssetState, NodeState } from '../../contract.ts';
import { NEED_Y, SPREAD_MAX, polar } from '../../layout/index.ts';
import { look, PALETTE } from '../../look/index.ts';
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

test('every need draws in one line object (two calls) at its layout place, NEED_Y plus its spread; the pick target draws nothing', () => {
  const { handle, formOf } = make();
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(1, 0, 0) });
  const meshes = handle.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0]!.count, 3);
  assert.equal(meshes[0]!.visible, false);
  assert.deepEqual(meshes[0]!.userData.ids, NEEDS.map((x) => x.id));
  assert.deepEqual(handle.pick, [meshes[0]]);
  const drawn = handle.group.children.filter((o) => o.visible);
  assert.equal(drawn.length, 2, 'one line object: its cores and its halo');
  // the pick target is hit by a ray through a need, and names it
  const at = new THREE.Vector3(...polar(NEEDS[2]!.a, NEEDS[2]!.r, NEED_Y + NEEDS[2]!.spread));
  handle.group.updateMatrixWorld(true);
  const hits = new THREE.Raycaster(at.clone().add(new THREE.Vector3(0, 5, 0)), new THREE.Vector3(0, -1, 0)).intersectObjects(handle.pick!, false);
  assert.equal(meshes[0]!.userData.ids[hits[0]!.instanceId!], 'need:c');
  for (const need of NEEDS) {
    const want = polar(need.a, need.r, NEED_Y + need.spread);
    formOf(need.id)!.at.forEach((v, i) => assert.ok(Math.abs(v - want[i]!) < 1e-6, `${need.id} axis ${i}`));
    assert.ok(formOf(need.id)!.at[1] <= NEED_Y + SPREAD_MAX + 1e-6);
  }
  handle.dispose();
});

test('filling: a need that becomes served brightens over FILL_S, and dims when it no longer is', () => {
  const { handle, formOf } = make();
  const full: AssetState = { reduced: false, tier: 'high', nodes: nodes(0, 0, 0) };
  handle.update(1 / 60, full);
  assert.equal(formOf('need:a')!.fill, 0);
  const served: AssetState = { ...full, nodes: nodes(1, 0, 0) };
  handle.update(FILL_S / 2, served);
  const half = formOf('need:a')!.fill;
  assert.ok(half > 0.3 && half < 0.7, `half way: ${half}`);
  assert.ok(formOf('need:a')!.alpha > formOf('need:b')!.alpha, 'half served is brighter than unserved');
  handle.update(FILL_S, served);
  assert.equal(formOf('need:a')!.fill, 1);
  assert.ok(formOf('need:a')!.coreAlpha > 0 && formOf('need:b')!.coreAlpha === 0, 'served has its core, unserved none');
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
  assert.ok(formOf('need:a')!.scale > 1.2 && formOf('need:c')!.scale > 1.2 && Math.abs(formOf('need:b')!.scale - 1) < 1e-4);
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0), isolate: 'tool' });
  assert.ok(NEEDS.every((x) => formOf(x.id)!.dimmed && formOf(x.id)!.opacity < 0.5));
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(0, 1, 0), isolate: 'need' });
  assert.ok(NEEDS.every((x) => !formOf(x.id)!.dimmed && formOf(x.id)!.opacity === 1));
  const probe = (handle.group.userData.probe as () => { count: number; needs: DrawnNeed[] })();
  assert.equal(probe.count, 3);
  assert.deepEqual(probe.needs.map((x) => x.served), [false, true, false]);
  handle.dispose();
});

test('the owner\'s recolour (2026-12-07): bigger, in need.vivid, the wire on the bloom layer; served and unserved still differ without colour', () => {
  const { handle, formOf } = make();
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes: nodes(1, 0, 0) });
  const probe = (handle.group.userData.probe as () => { size: number })();
  // larger than the frame's 0.035, and its footprint (a diamond, 2·h²) still under a lit tool voxel's (0.075²)
  assert.ok(probe.size >= 0.05, `half-size ${probe.size}`);
  assert.ok(2 * probe.size ** 2 < 0.075 ** 2 && 2 * probe.size < 0.075 * Math.SQRT2, `footprint ${2 * probe.size ** 2} against the voxel's ${0.075 ** 2}`);
  const [core, halo] = handle.group.children.filter((o) => o.visible) as THREE.Mesh[];
  const colour = (core!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(`#${colour.getHexString().toUpperCase()}`, PALETTE.dark.needVivid);
  assert.ok(core!.layers.isEnabled(look.layers.bloom) && halo!.layers.isEnabled(look.layers.bloom), 'the wire glows (bloom member)');
  // the bloom source takes a higher emission than the screen, and hands the screen's back
  const emission = () => (core!.material as THREE.ShaderMaterial).uniforms.uEmission!.value as number;
  const screen = emission();
  (core!.userData.bloomSource as (on: boolean) => void)(true);
  assert.ok(emission() > screen, `source emission ${emission()} over the screen's ${screen}`);
  (core!.userData.bloomSource as (on: boolean) => void)(false);
  assert.equal(emission(), screen);
  const served = formOf('need:a')!, hollow = formOf('need:b')!;
  assert.ok(served.alpha > hollow.alpha && served.coreAlpha > 0 && hollow.coreAlpha === 0, 'brightness and a core, not colour, tell them apart');
  handle.dispose();
});
