// The free note factory, observed from outside: one line object of wire tiles in the notes wedge,
// bobbing inside the spread bound, read back through `group.userData.formOf(id)` and `probe()`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import mock from '../../data/mock.json' with { type: 'json' };
import { constellations, galaxyLayout, SPREAD_MAX, STAR_Y, type MockData } from '../../layout/index.ts';
import { look } from '../../look/index.ts';
import { createFreeNote, type DrawnNote, type NotePlace } from './factory.ts';
import { DEMO_NOTES } from './demo.ts';
import { bobHeight } from './form.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);
const wedge = constellations(data, layout)['notes']!;
const inWedge = (n: { a: number; r: number }) => n.a >= wedge.a0 && n.a <= wedge.a1 && n.r >= wedge.r0 && n.r <= wedge.r1;

test('the demo notes sit in the notes wedge, inside its band', () => {
  assert.ok(DEMO_NOTES.length >= 5);
  for (const n of DEMO_NOTES) assert.ok(inWedge(n), n.id);
});

test('bobHeight never lifts a note past the spread bound', () => {
  for (const spread of [0, 0.05, SPREAD_MAX - 0.01, SPREAD_MAX]) {
    for (let k = 0; k <= 1; k += 0.05) {
      const b = bobHeight(spread, k);
      assert.ok(b >= 0 && spread + b <= SPREAD_MAX + 1e-12, `spread ${spread} phase ${k}: ${b}`);
    }
  }
});

test('notes draw in one line object (two calls), bob gently over time within the bound, and rest under reduced motion', () => {
  const handle = createFreeNote({ theme: 'dark', notes: DEMO_NOTES }, look);
  const formOf = handle.group.userData.formOf as (id: string) => DrawnNote;
  const meshes = handle.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0]!.visible, false, 'the pick target draws nothing');
  assert.deepEqual(handle.pick, meshes);
  assert.equal(handle.group.children.filter((o) => o.visible).length, 2, 'one line object: its cores and its halo');
  // the pick target is hit by a ray through a note from above, and names it
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  handle.group.updateMatrixWorld(true);
  const at = new THREE.Vector3(...formOf(DEMO_NOTES[3]!.id).at);
  const hits = new THREE.Raycaster(at.clone().add(new THREE.Vector3(0, 5, 0)), new THREE.Vector3(0, -1, 0)).intersectObjects(handle.pick!, false);
  assert.equal(meshes[0]!.userData.ids[hits[0]!.instanceId!], DEMO_NOTES[3]!.id);
  const heights = new Map<string, number[]>();
  for (let f = 0; f < 240; f++) {
    handle.update(1 / 30, { reduced: false, tier: 'high' });
    for (const n of DEMO_NOTES) {
      const d = formOf(n.id);
      const lift = d.at[1] - STAR_Y;
      assert.ok(lift >= n.spread - 1e-6 && lift <= SPREAD_MAX + 1e-6, `${n.id}: ${lift}`);
      const planar = Math.hypot(d.at[0], d.at[2]) * 100;
      assert.ok(Math.abs(planar - n.r) < 1e-3, `${n.id} keeps its radius`);
      heights.set(n.id, [...(heights.get(n.id) ?? []), d.at[1]]);
    }
  }
  for (const [id, h] of heights) assert.ok(Math.max(...h) - Math.min(...h) > 0.005, `${id} bobs`);
  handle.update(1 / 60, { reduced: true, tier: 'high' });
  assert.ok(DEMO_NOTES.every((n) => Math.abs(formOf(n.id).at[1] - (STAR_Y + n.spread)) < 1e-6), 'at rest under reduced motion');
  handle.dispose();
});

test('hover and focus enlarge a note; isolating another kind dims every note', () => {
  const notes: NotePlace[] = DEMO_NOTES.slice(0, 3);
  const handle = createFreeNote({ theme: 'dark', notes }, look);
  const formOf = handle.group.userData.formOf as (id: string) => DrawnNote;
  handle.update(1 / 60, { reduced: true, tier: 'high', hover: notes[0]!.id, focus: notes[1]!.id });
  assert.ok(formOf(notes[0]!.id).scale > 1.2 && formOf(notes[1]!.id).scale > 1.2 && Math.abs(formOf(notes[2]!.id).scale - 1) < 1e-4);
  handle.update(1 / 60, { reduced: true, tier: 'high', isolate: 'need' });
  assert.ok(notes.every((n) => formOf(n.id).dimmed && formOf(n.id).opacity < 0.5));
  handle.update(1 / 60, { reduced: true, tier: 'high', isolate: 'note' });
  assert.ok(notes.every((n) => !formOf(n.id).dimmed));
  handle.dispose();
});
