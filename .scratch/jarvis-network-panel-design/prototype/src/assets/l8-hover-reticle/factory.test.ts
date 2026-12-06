/**
 * L8.1 and L8.2 in plain Node, against a hand-made locate: the reticle works off any id the hover
 * reports (free notes included, which the mock data does not have yet), snaps in 120 ms, appears at
 * once under reduced motion; the halo follows the focus, skips tiers, and does not turn under reduced
 * motion. The meta prototype's own checks are in scripts/check-meta-14.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { look } from '../../look/index.ts';
import type { Vec3 } from '../../layout/index.ts';
import { createHoverReticle, HALF_PX, SNAP_FROM, SNAP_S, type Locate } from './factory.ts';
import { createFocusHalo, RADIUS } from '../l8-focus-halo/factory.ts';
import * as THREE from 'three';
import { PALETTE } from '../../look/palette.ts';

const PLACES: Record<string, { at: Vec3; kind: string }> = {
  star: { at: [1, 0.1, 2], kind: 'tool' },
  need: { at: [-1, 0.2, 2], kind: 'need' },
  note: { at: [2, 0.05, -1], kind: 'note' },
  cell: { at: [3, 0, 0], kind: 'cluster' },
  T3: { at: [0, 0, -2.6], kind: 'tier' },
};
const locate: Locate = (id) => PLACES[id] ?? null;
type Probe = { id: string | null; kind: string | null; visible: boolean; snap: number; at: Vec3; halfPx: number; opacity: number };
type HaloProbe = { id: string | null; visible: boolean; angle: number; at: Vec3; radius: number };

test('the reticle shows on every kind the hover can name, at its place, sized by kind; hidden otherwise', () => {
  const r = createHoverReticle({ theme: 'dark', locate }, look);
  const probe = () => r.group.userData.probe() as Probe;
  for (const [id, place] of Object.entries(PLACES)) {
    r.update(1 / 60, { reduced: true, tier: 'high', hover: id });
    const p = probe();
    assert.equal(p.visible, true, id);
    assert.equal(p.id, id);
    assert.deepEqual(p.at, place.at);
    assert.equal(p.halfPx, HALF_PX[place.kind as keyof typeof HALF_PX]);
  }
  for (const hover of [null, undefined, 'nowhere']) {
    r.update(1 / 60, { reduced: true, tier: 'high', hover });
    assert.equal(probe().visible, false, String(hover));
  }
  r.dispose();
});

test('the reticle snaps in 120 ms under full motion, and at once under reduced motion', () => {
  const r = createHoverReticle({ theme: 'dark', locate }, look);
  const probe = () => r.group.userData.probe() as Probe;
  const dt = 1 / 60;
  r.update(0.1, { reduced: false, tier: 'high', hover: 'star' }); // a stale first dt does not count
  assert.equal(probe().snap, 0);
  assert.equal(probe().halfPx, HALF_PX.tool * SNAP_FROM);
  assert.equal(r.group.userData.busy(), true);
  let frames = 0;
  while (probe().snap < 1 && frames < 100) { r.update(dt, { reduced: false, tier: 'high', hover: 'star' }); frames += 1; }
  assert.ok(Math.abs(frames * dt - SNAP_S) <= dt + 1e-9, `${frames} frames`);
  assert.equal(probe().halfPx, HALF_PX.tool);
  assert.equal(r.group.userData.busy(), false);
  // to the next element: it slides from the last one
  r.update(dt, { reduced: false, tier: 'high', hover: 'need' });
  assert.deepEqual(probe().at, PLACES.star!.at);
  r.update(SNAP_S, { reduced: false, tier: 'high', hover: 'need' });
  assert.deepEqual(probe().at, PLACES.need!.at);
  // reduced: at rest on the first frame
  r.update(dt, { reduced: true, tier: 'high', hover: 'cell' });
  assert.equal(probe().snap, 1);
  assert.deepEqual(probe().at, PLACES.cell!.at);
  assert.equal(probe().halfPx, HALF_PX.cluster);
  r.dispose();
});

test('the halo sits on the focus, skips a tier, turns slowly, and not under reduced motion', () => {
  const h = createFocusHalo({ theme: 'dark', locate }, look);
  const probe = () => h.group.userData.probe() as HaloProbe;
  for (const id of ['star', 'need', 'note', 'cell']) {
    h.update(1 / 60, { reduced: true, tier: 'high', focus: id });
    assert.equal(probe().visible, true, id);
    assert.deepEqual(probe().at, PLACES[id]!.at);
    assert.equal(probe().radius, RADIUS[PLACES[id]!.kind as keyof typeof RADIUS]);
  }
  h.update(1 / 60, { reduced: true, tier: 'high', focus: 'T3' });
  assert.equal(probe().visible, false, 'no halo on a tier');
  h.update(1 / 60, { reduced: true, tier: 'high', focus: null });
  assert.equal(probe().visible, false);
  const still = probe().angle;
  for (let i = 0; i < 60; i++) h.update(1 / 60, { reduced: true, tier: 'high', focus: 'star' });
  assert.equal(probe().angle, still, 'reduced: no turn');
  for (let i = 0; i < 60; i++) h.update(1 / 60, { reduced: false, tier: 'high', focus: 'star' });
  assert.ok(probe().angle > still, 'full motion: it turns');
  h.dispose();
});

// Ticket 38 (spec revision 3, D11): the new forms. The timings and triggers above are today's, unchanged.
test('the reticle is four kit voxels in hud.neon, one at each corner of its box, in one draw call', () => {
  const r = createHoverReticle({ theme: 'dark', locate }, look);
  const meshes: THREE.InstancedMesh[] = [];
  r.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) meshes.push(o as THREE.InstancedMesh); });
  assert.equal(meshes.length, 1);
  const mesh = meshes[0]!;
  assert.equal(mesh.userData.kit, 'voxel');
  assert.equal(mesh.count, 4);
  r.update(1 / 60, { reduced: true, tier: 'high', hover: 'cell' });
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), c = new THREE.Color();
  const corners = [0, 1, 2, 3].map((i) => { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); return [Math.round(p.x), Math.round(p.y)] as const; });
  assert.ok(corners.every(([x, y]) => Math.abs(x) === HALF_PX.cluster && Math.abs(y) === HALF_PX.cluster), JSON.stringify(corners));
  assert.equal(new Set(corners.map((xy) => xy.join())).size, 4);
  mesh.getColorAt(0, c);
  assert.equal(`#${c.getHexString().toUpperCase()}`, PALETTE.dark.hudIceNeon.toUpperCase());
  r.dispose();
});

test('the halo is a closed pixel-stepped ring in tile.hot: every step runs along x or z, every end shared by two', () => {
  const h = createFocusHalo({ theme: 'dark', locate }, look);
  h.update(1 / 60, { reduced: true, tier: 'high', focus: 'star' });
  const cores: THREE.Mesh[] = [];
  h.group.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.pass !== 'halo') cores.push(o as THREE.Mesh); });
  assert.equal(cores.length, 1);
  const g = cores[0]!.geometry;
  const s = g.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute, e = g.getAttribute('instanceEnd') as THREE.InterleavedBufferAttribute;
  const style = g.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
  const ends = new Map<string, number>();
  const key = (x: number, z: number) => `${x.toFixed(4)},${z.toFixed(4)}`;
  let steps = 0;
  for (let i = 0; i < s.count; i++) {
    if (style.getW(i) === 1) continue; // the four capped ticks
    steps += 1;
    assert.ok(Math.abs(s.getX(i) - e.getX(i)) < 1e-6 || Math.abs(s.getZ(i) - e.getZ(i)) < 1e-6, `step ${i} is axis-aligned`);
    for (const k of [key(s.getX(i), s.getZ(i)), key(e.getX(i), e.getZ(i))]) ends.set(k, (ends.get(k) ?? 0) + 1);
  }
  assert.ok(steps >= 16, `${steps} steps`);
  assert.ok([...ends.values()].every((n) => n === 2), 'closed');
  // ticks included, nothing reaches past 1.1 radii: a need at the inner edge (r 0.90, radius 0.18) stays outside the centre (r 0.70)
  let reach = 0;
  for (let i = 0; i < s.count; i++) reach = Math.max(reach, Math.hypot(s.getX(i), s.getZ(i)), Math.hypot(e.getX(i), e.getZ(i)));
  assert.ok(reach <= 1.1 + 1e-6, `reach ${reach}`); // float32 buffers
  const colour = (cores[0]!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color;
  assert.equal(`#${colour.getHexString().toUpperCase()}`, PALETTE.dark.tileHot.toUpperCase());
  h.dispose();
});
