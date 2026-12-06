/** The map's anchors (anchors.ts, spec revision 3 AC-1), in plain Node: whole, stable, and the D1 numbers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../data/mock.json' with { type: 'json' };
import { anchorDiff, mapAnchors } from './anchors.ts';
import { metaContext } from './context.ts';
import type { MetaData } from './context.ts';

const ctx = metaContext(mock as unknown as MetaData);

test('the anchors hold every star, need and note, every gem slot, wedge and label, and the D1 radii and heights', () => {
  const a = mapAnchors(ctx);
  const kinds = new Set(a.elements.map((e) => e.kind));
  assert.ok(kinds.has('tool') && kinds.has('need'));
  assert.equal(a.gems.length, ctx.cartouches.length);
  assert.equal(a.wedges.length, ctx.wedges.length);
  assert.equal(a.labels.length, ctx.wedges.length);
  assert.equal(a.tierAnchors.length, ctx.wedges.filter((w) => !w.notes).length);
  assert.ok(a.bands.length > 0 && a.sigils.length > 0);
  assert.deepEqual(a.heights, { LIFT: 0.26, NEED_Y: 0.1, STAR_Y: 0.012, CLUSTER_Y: 0.01 });
  assert.equal(a.radii.CENTRE_RADIUS, 70);
  assert.equal(a.radii.sigilRing, 462);
  assert.deepEqual(a.radii.guideRings, [160, 280, 360]);
});

test('the anchors are stable: the same context gives the same JSON, and a moved anchor is reported by its path', () => {
  const a = mapAnchors(ctx), b = mapAnchors(metaContext(mock as unknown as MetaData));
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(anchorDiff(a, b), []);
  const moved = JSON.parse(JSON.stringify(b));
  moved.gems[0].world[0] += 0.001;
  assert.deepEqual(anchorDiff(a, moved), [`gems[0].world[0]: ${a.gems[0]!.world[0]} → ${moved.gems[0].world[0]}`]);
});
