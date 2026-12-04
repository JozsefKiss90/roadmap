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
