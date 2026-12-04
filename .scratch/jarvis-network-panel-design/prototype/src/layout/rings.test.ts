// Planar placements: cluster cartouches, the sigil ring, and the reserved centre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../data/mock.json' with { type: 'json' };
import {
  galaxyLayout, galaxyNodes, nodeWorld, freeElements, freeNotePositions, clusterCartouches, sigilRing,
  CENTRE_RADIUS, CENTRE_RADIUS_WORLD, insideCentre, RADII, S, type MockData, type Vec3,
} from './index.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);
const cartouches = clusterCartouches(data, layout);
const sigils = sigilRing(layout);
const EPS = 1e-9;

test('one cartouche per cluster, every one on y = 0 inside its own tier wedge', () => {
  assert.equal(cartouches.length, 57);
  assert.deepEqual(cartouches.map((c) => c.id).sort(), data.clusters.map((c) => c.id).sort());
  for (const c of cartouches) {
    const w = layout.wedges.find((x) => x.id === c.tier)!;
    assert.equal(c.world[1], 0, c.id);
    assert.ok(c.a0 >= w.a0 - EPS && c.a1 <= w.a1 + EPS && c.a0 < c.a && c.a < c.a1, c.id);
    assert.ok(c.r0 <= c.r && c.r <= c.r1, c.id);
  }
});

test('cartouches are evenly spaced inside each wedge, with equal margins at both ends', () => {
  for (const w of layout.wedges.filter((x) => !x.notes)) {
    const row = cartouches.filter((c) => c.tier === w.id).sort((p, q) => p.a - q.a);
    assert.ok(row.length > 0, w.id);
    const step = (w.a1 - w.a0) / row.length;
    row.forEach((c, k) => {
      assert.ok(Math.abs(c.a - (w.a0 + (k + 0.5) * step)) < EPS, `${c.id} not at slot ${k}`);
    });
    const radii = new Set(row.map((c) => c.r));
    assert.equal(radii.size, 1, `${w.id} cartouches share one radius`);
  }
});

test('the sigil ring has one numeral and one zodiac position per tier wedge, T0 written N', () => {
  assert.deepEqual(sigils.map((s) => s.tier), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
  assert.deepEqual(sigils.map((s) => s.numeral), ['N', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
  assert.deepEqual(sigils.map((s) => s.zodiac.sign),
    ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio']);
  assert.deepEqual(sigils.map((s) => s.zodiac.glyph), ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏']);
  for (const s of sigils) {
    const w = layout.wedges.find((x) => x.id === s.tier)!;
    for (const p of [s.numeralAt, s.zodiacAt]) {
      assert.equal(p.world[1], 0, s.tier);
      assert.equal(p.r, RADII.sigilRing, s.tier);
      assert.ok(p.a > w.a0 && p.a < w.a1, `${s.tier} sigil outside its wedge`);
    }
    assert.ok(s.numeralAt.a < s.zodiacAt.a, `${s.tier}: numeral first, clockwise`);
  }
});

test('the sigil ring lies between the plates and the tier labels', () => {
  assert.ok(RADII.sigilRing > RADII.plateOuter && RADII.sigilRing < RADII.tierLabel);
});

test('the reserved centre radius is the inner edge of the stone', () => {
  assert.equal(CENTRE_RADIUS, RADII.plateInner);
  assert.equal(CENTRE_RADIUS_WORLD, CENTRE_RADIUS * S);
  assert.ok(insideCentre([0, 0, 0]));
  assert.ok(insideCentre([0.69, 0.3, 0]));
  assert.ok(!insideCentre([0, 0, -0.7]));
});

test('no position any layout function produces falls inside the reserved centre radius', () => {
  const notes = freeNotePositions(Array.from({ length: 40 }, (_, i) => `note:${i}`), layout);
  const statuses = [0, 1, 2] as const;
  const worlds: [string, Vec3][] = [
    ...galaxyNodes(data, layout).flatMap((n) => statuses.map((s) => [n.id, nodeWorld(n, s)] as [string, Vec3])),
    ...statuses.flatMap((s) => freeElements(data, layout, () => s, notes).map((e) => [e.id, e.world] as [string, Vec3])),
    ...cartouches.map((c) => [c.id, c.world] as [string, Vec3]),
    ...sigils.flatMap((s) => [[s.tier + ' numeral', s.numeralAt.world], [s.tier + ' zodiac', s.zodiacAt.world]] as [string, Vec3][]),
  ];
  assert.ok(worlds.length > 3000);
  for (const [id, w] of worlds) assert.ok(!insideCentre(w), `${id} inside the centre`);
  const radii = [...Object.values(layout.pos).map((p) => p[1]), ...notes.map((n) => n.r), ...cartouches.flatMap((c) => [c.r0, c.r1])];
  for (const r of radii) assert.ok(r >= CENTRE_RADIUS);
});
