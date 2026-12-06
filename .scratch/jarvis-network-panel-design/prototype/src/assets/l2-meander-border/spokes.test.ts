/**
 * L2.2 spokes (spec revision 3, D9): the flat tiles along each wedge boundary, in plain Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spokeTiles } from './spokes.ts';

test('each boundary carries a tile every 13 layout units (0.13 world) from r 84 to r 432: 27 tiles', () => {
  const tiles = spokeTiles([0.4]);
  assert.equal(tiles.length, 27);
  assert.ok(Math.abs(tiles[0]!.r - 84) < 1e-9);
  assert.ok(tiles.every((t, i) => i === 0 || Math.abs(t.r - tiles[i - 1]!.r - 13) < 1e-6));
  assert.ok(tiles[tiles.length - 1]!.r <= 432);
  assert.ok(tiles.every((t) => t.a === 0.4), 'on the boundary angle');
});

test('every fifth tile, from the first, is hot', () => {
  const tiles = spokeTiles([0.4]);
  assert.deepEqual(tiles.flatMap((t, i) => (t.hot ? [i] : [])), [0, 5, 10, 15, 20, 25]);
});

test('every boundary gets its own run, the notes wedge\'s too', () => {
  const tiles = spokeTiles([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(tiles.length, 9 * 27);
  assert.deepEqual([...new Set(tiles.map((t) => t.a))], [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});
