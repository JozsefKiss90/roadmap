/**
 * L2.2 spokes (spec revision 3, D9): the flat tiles along each wedge boundary, in plain Node. v5 (the
 * owner's request of 2026-12-07): the run reaches in to the sphere and out into the dial's gap, and its
 * glowing tiles close the authority bands where the spoke crosses them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandRows } from '../l3-authority-rings/tiles.ts';
import { CENTRE_RADIUS } from '../../layout/index.ts';
import { DIAL_RADIUS, SPOKE_STEP, spokeTiles } from './spokes.ts';

test('v5: each boundary\'s run starts just outside the sphere, inside the old start (r 84), and ends in the dial\'s gap', () => {
  const tiles = spokeTiles([0.4]);
  assert.ok(tiles[0]!.r < 84 && tiles[0]!.r === CENTRE_RADIUS - 8, `starts at r ${tiles[0]!.r}`);
  assert.equal(tiles.at(-1)!.r, DIAL_RADIUS);
  assert.equal(DIAL_RADIUS, 462, 'the L2.3 dial radius');
  assert.ok(tiles.every((t, i) => i === 0 || t.r > tiles[i - 1]!.r), 'inner to outer, no two at one radius');
  assert.ok(tiles.every((t) => t.a === 0.4), 'on the boundary angle');
});

test('v5: the hot (glowing) tiles are exactly the band crossings, one per band row, in the band\'s tile size', () => {
  const tiles = spokeTiles([0.4]);
  const rows = bandRows();
  const hot = tiles.filter((t) => t.hot);
  assert.equal(hot.length, rows.length, 'six band rows: 3 + 2 + 1');
  assert.equal(rows.length, 6);
  hot.forEach((t, i) => {
    assert.ok(Math.abs(t.r - rows[i]!.r * 100) < 1e-9, `hot tile ${i} on band row r ${rows[i]!.r}`);
    assert.equal(t.size, rows[i]!.size);
  });
});

test('v5: the plain tiles keep a 13-unit step and stand clear of the band tiles', () => {
  const tiles = spokeTiles([0.4]);
  const plain = tiles.filter((t) => !t.hot && t.r !== DIAL_RADIUS);
  const hot = tiles.filter((t) => t.hot);
  for (const p of plain) {
    assert.ok(Math.abs(((p.r - plain[0]!.r) / SPOKE_STEP) - Math.round((p.r - plain[0]!.r) / SPOKE_STEP)) < 1e-9, `r ${p.r} on the step`);
    assert.ok(hot.every((h) => Math.abs(h.r - p.r) >= SPOKE_STEP * 0.6), `r ${p.r} clear of the bands`);
  }
});

test('every boundary gets its own run, the notes wedge\'s too', () => {
  const one = spokeTiles([0]).length;
  const tiles = spokeTiles([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(tiles.length, 9 * one);
  assert.deepEqual([...new Set(tiles.map((t) => t.a))], [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});
