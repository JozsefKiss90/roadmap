// The tool star's standing statuses must differ by form alone (ticket 10): size, lift, edge
// strength, opacity, split facets, pillar and strike. Expected values come from the spec's table
// (L6.1 to L6.5) and the original prototype's star radii (galaxy.js: 3.2, 2.4 and 1.8 px).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIFT, STAR_Y } from '../../layout/index.ts';
import { starForm, starHeight } from './form.ts';

test('implemented: full size, full neon edges, opaque, whole', () => {
  const f = starForm(1);
  assert.equal(f.scale, 1);
  assert.equal(f.edge, 1);
  assert.equal(f.opacity, 1);
  assert.equal(f.split, 0);
  assert.equal(f.strike, false);
});

test('raised: an implemented star is lifted to LIFT and stands on a pillar, unless lift is off', () => {
  assert.equal(starForm(1).pillar, true);
  assert.equal(starHeight(1, 0.05), LIFT + 0.05);
  assert.equal(starForm(1, { raise: false }).pillar, false);
  assert.equal(starHeight(1, 0.05, { raise: false }), STAR_Y + 0.05);
  assert.equal(starHeight(0, 0.05), STAR_Y + 0.05);
});

test('catalogued: the original 1.8 / 3.2 size, dim edges, no glow, no pillar', () => {
  const f = starForm(0, { catalogued: 'plain' });
  assert.equal(f.scale, 1.8 / 3.2);
  assert.ok(f.edge <= 0.32); // look pin: was 0.2; spec D12 rank 5 puts the catalogued index (= its edge) in 0.18 to 0.32
  assert.equal(f.glow, 0);
  assert.equal(f.pillar, false);
  assert.equal(f.opacity, 1);
});

test('faint: catalogued under Dim is smaller and see-through (0.4, the original faint)', () => {
  const plain = starForm(0, { catalogued: 'plain' });
  const faint = starForm(0);
  assert.ok(faint.scale < plain.scale && faint.scale > 0);
  assert.equal(faint.opacity, 0.4);
});

test('hidden: under Hide a star has no size and no overlays', () => {
  const f = starForm(0, { hidden: true });
  assert.equal(f.scale, 0);
  assert.equal(f.pillar, false);
  assert.equal(f.strike, false);
});

test('retired: the original 2.4 / 3.2 size, split facets, a strike, desaturated', () => {
  const f = starForm(2);
  assert.equal(f.scale, 2.4 / 3.2);
  assert.ok(f.split > 0);
  assert.equal(f.strike, true);
  assert.equal(f.pillar, false);
  assert.ok(f.saturation < 0.5);
});

test('the five forms are pairwise distinct without colour', () => {
  const forms = [starForm(1, { raise: false }), starForm(1), starForm(0, { catalogued: 'plain' }), starForm(0), starForm(2)];
  const key = (f: ReturnType<typeof starForm>) => [f.scale, f.edge, f.opacity, f.split, f.pillar, f.strike].join('|');
  assert.equal(new Set(forms.map(key)).size, 5);
  assert.notEqual(starHeight(1, 0), starHeight(1, 0, { raise: false }));
});
