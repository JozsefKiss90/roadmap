/** L1.1 disc-dust: the arms follow the tier wedges of the layout maths and keep out of the reserved centre. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { CENTRE_RADIUS, galaxyLayout, S, type MockData } from '../../layout/index.ts';
import { DUST_SPRITE_MAX, dustArms, dustField, dustPoint } from './arms.ts';

const layout = galaxyLayout(mock as unknown as MockData);
const tiers = layout.wedges.filter((w) => !w.notes);
/** Half a sprite's widest quad, in layout units: how far a sprite reaches from its centre. */
const reach = DUST_SPRITE_MAX / 2 / S * Math.SQRT2;

test('one arm per tier wedge, none in the notes wedge', () => {
  const arms = dustArms(layout.wedges);
  assert.deepEqual(arms.map((a) => a.id), tiers.map((w) => w.id));
  assert.equal(arms.length, 8);
});

test('every point of every arm, at every flow phase and jitter, stays in its wedge and its sprite clears the centre', () => {
  for (const arm of dustArms(layout.wedges)) {
    for (let f = 0; f <= 1; f += 1 / 64) {
      for (const ja of [-1, -0.5, 0, 0.5, 1]) {
        for (const jr of [-1, 0, 1]) {
          const p = dustPoint(arm, f, ja, jr);
          assert.ok(p.a >= arm.a0 && p.a <= arm.a1, `${arm.id} f=${f}: angle ${p.a} outside [${arm.a0}, ${arm.a1}]`);
          assert.ok(p.r - reach > CENTRE_RADIUS, `${arm.id} f=${f}: a sprite at radius ${p.r} reaches into the centre`);
        }
      }
    }
  }
});

test('an arm is a log spiral: its radius grows by a constant factor per radian of sweep', () => {
  const arm = dustArms(layout.wedges)[3]!;
  const p0 = dustPoint(arm, 0.2, 0, 0), p1 = dustPoint(arm, 0.5, 0, 0), p2 = dustPoint(arm, 0.8, 0, 0);
  const k01 = Math.log(p1.r / p0.r) / (p1.a - p0.a), k12 = Math.log(p2.r / p1.r) / (p2.a - p1.a);
  assert.ok(k01 > 0);
  assert.ok(Math.abs(k01 - k12) < 1e-9);
});

test('the seeded field is deterministic, holds the asked count, and every sprite sits in its own wedge', () => {
  const a = dustField(layout.wedges, 4000, 7), b = dustField(layout.wedges, 4000, 7);
  assert.equal(a.length, 4000);
  assert.deepEqual(a.slice(0, 20), b.slice(0, 20));
  const byId = new Map(tiers.map((w) => [w.id, w]));
  for (const s of a) {
    const w = byId.get(s.arm.id)!;
    const p = dustPoint(s.arm, s.f, s.ja, s.jr);
    assert.ok(p.a >= w.a0 && p.a <= w.a1 && p.r - reach > CENTRE_RADIUS);
    assert.ok(s.size > 0 && s.size <= DUST_SPRITE_MAX);
  }
  assert.equal(new Set(a.map((s) => s.arm.id)).size, 8, 'every arm gets sprites');
});
