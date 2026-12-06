/**
 * L3.1 authority rings (spec revision 3, D9): the bands of flat tiles, in plain Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringTiles, PITCH } from './tiles.ts';

const BOUNDARIES = [0.3, 1.1, 1.9, 2.6, 3.4, 4.2, 5.0, 5.7, 6.1];
const angular = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('the bands keep three, two and one rows, from the centre outward (r 160, 280, 360)', () => {
  const tiles = ringTiles(BOUNDARIES);
  for (const [ring, rows] of [[160, 3], [280, 2], [360, 1]] as const) {
    const own = tiles.filter((t) => t.ring === ring);
    assert.equal(new Set(own.map((t) => t.r)).size, rows, `r ${ring}`);
    assert.ok(own.every((t) => Math.abs(t.r - ring * 0.01) <= PITCH * (rows - 1) / 2 + 1e-9), `r ${ring}: rows centred on the ring`);
  }
});

test('the middle row is the core colour, the edge rows the edge colour', () => {
  const tiles = ringTiles(BOUNDARIES);
  const r160 = tiles.filter((t) => t.ring === 160);
  assert.ok(r160.filter((t) => Math.abs(t.r - 1.6) < 1e-9).every((t) => t.core));
  assert.ok(r160.filter((t) => Math.abs(t.r - 1.6) > 1e-9).every((t) => !t.core));
  assert.ok(tiles.filter((t) => t.ring === 360).every((t) => t.core), 'a one-row band is its own middle row');
});

test('the strength falls outward, and the tiles with it', () => {
  const size = (ring: number) => ringTiles([]).find((t) => t.ring === ring)!.size;
  assert.ok(size(160) > size(280) && size(280) > size(360));
});

test('no tile lies where a spoke passes (angular distance × r < 0.9 pitch), and only there are tiles skipped', () => {
  const tiles = ringTiles(BOUNDARIES);
  for (const t of tiles) for (const b of BOUNDARIES) assert.ok(angular(t.a, b) * t.r >= PITCH * 0.9, `a tile at r ${t.r} sits on the spoke at ${b}`);
  const full = ringTiles([]);
  assert.ok(full.length > tiles.length);
  // every tile of the full band that is clear of the spokes is kept
  const kept = full.filter((t) => BOUNDARIES.every((b) => angular(t.a, b) * t.r >= PITCH * 0.9));
  assert.equal(kept.length, tiles.length);
});

test('with no spokes a row is a closed circle of tiles one pitch apart', () => {
  const row = ringTiles([]).filter((t) => t.ring === 360);
  assert.equal(row.length, Math.floor((Math.PI * 2 * 3.6) / PITCH));
});
