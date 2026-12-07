// The tool voxel's form per standing status (spec revision 3, D10; ticket 36). Each status must
// differ from every other by form alone, with colour removed (AC-3): size, fill, outline and stem.
// Expected values come from the direction frame's S0 drawing `toolVoxels` (implemented 0.075 with
// an outline, catalogued under Dim at alpha 0.85, 0.036 for AC-7) and the spec's D10 rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIFT, STAR_Y } from '../../layout/index.ts';
import { starForm, starHeight, type StarForm } from './form.ts';

test('implemented: the S0 lit cube, 0.075, opaque, with the voxel.edge outline, blooming', () => {
  const f = starForm(1, { raise: false });
  assert.equal(f.size, 0.075);
  assert.equal(f.fill, 'lit');
  assert.equal(f.fillAlpha, 1);
  assert.equal(f.outline, 'edge');
  assert.equal(f.stem, false);
  assert.equal(f.bloom, true);
});

test('raised: an implemented tool is lifted to LIFT on its stem, unless lift is off', () => {
  assert.equal(starForm(1).stem, true);
  assert.equal(starHeight(1, 0.05), LIFT + 0.05);
  assert.equal(starHeight(1, 0.05, { raise: false }), STAR_Y + 0.05);
  assert.equal(starHeight(0, 0.05), STAR_Y + 0.05);
});

test('faint (catalogued under Dim, the panel at rest): the S0 catalogued cube at alpha 0.85, raised to 0.036 for the 2 px floor (AC-7) and to 0.037 by the owner (2026-12-07, L6.4 v5), no outline, never blooms', () => {
  const f = starForm(0);
  assert.equal(f.size, 0.037);
  assert.equal(f.fill, 'catalogued');
  assert.equal(f.fillAlpha, 0.85);
  assert.equal(f.outline, null);
  assert.equal(f.bloom, false);
});

test('catalogued (plain, the bare status): larger and solid, still under the implemented cube', () => {
  const plain = starForm(0, { catalogued: 'plain' }), faint = starForm(0);
  assert.equal(plain.fill, 'catalogued');
  assert.ok(plain.size > faint.size && plain.size < starForm(1).size);
  assert.ok(plain.fillAlpha > faint.fillAlpha);
  assert.equal(plain.bloom, false);
});

test('retired: a hollow outline, no fill, between catalogued and implemented in size, never blooms', () => {
  const f = starForm(2);
  assert.equal(f.fill, 'none');
  assert.equal(f.fillAlpha, 0);
  assert.equal(f.outline, 'retired');
  assert.equal(f.stem, false);
  assert.equal(f.bloom, false);
  assert.ok(f.size > starForm(0, { catalogued: 'plain' }).size && f.size < starForm(1).size);
});

test('hidden: under Hide a tool has no size, no stem and no outline', () => {
  const f = starForm(0, { hidden: true });
  assert.equal(f.size, 0);
  assert.equal(f.stem, false);
  assert.equal(f.outline, null);
});

test('the five forms are pairwise distinct with colour removed', () => {
  const forms = [starForm(1, { raise: false }), starForm(1), starForm(0, { catalogued: 'plain' }), starForm(0), starForm(2)];
  const key = (f: StarForm) => [f.size, f.fill === 'none' ? 'hollow' : 'filled', f.fillAlpha, f.outline !== null, f.stem].join('|');
  assert.equal(new Set(forms.map(key)).size, 5);
});
