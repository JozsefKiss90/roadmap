// The liveness marks as voxels (spec revision 3, D10; ticket 36), in plain numbers: where each
// mark's voxels sit round a tool's cube at a moment, for each liveness. They must read apart by form
// with colour removed (AC-3): four corner cubes, a ring of flat tiles, one flat tile. Periods and
// reduced motion are v1's: attention 1.2 s, active 2 s, idle 6 s, and still when reduced.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_PERIOD, liveVoxels, type LivePiece } from './form.ts';

const HALF = 0.0375; // an implemented cube's half edge
const at = (kind: 'attention' | 'active' | 'idle', t: number, motion = 1, seed = 0) => liveVoxels(kind, HALF, t, motion, seed);
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

test('the periods are v1\'s: attention 1.2 s, active 2 s, idle 6 s', () => {
  assert.deepEqual([LIVE_PERIOD.attention, LIVE_PERIOD.active, LIVE_PERIOD.idle], [1.2, 2, 6]);
});

test('attention: four cubes, one beyond each top corner of the tool\'s cube', () => {
  const pieces = at('attention', 0, 0);
  assert.equal(pieces.length, 4);
  for (const p of pieces) {
    assert.equal(p.yScale, 1, 'whole cubes, not tiles');
    assert.ok(p.at[1] > HALF, 'above the top face');
    assert.ok(Math.abs(p.at[0]) > HALF && Math.abs(p.at[2]) > HALF && near(Math.abs(p.at[0]), Math.abs(p.at[2])), 'out along a corner diagonal');
    assert.ok(p.size < HALF, 'smaller than the tool');
  }
  const quadrants = new Set(pieces.map((p) => `${Math.sign(p.at[0])}${Math.sign(p.at[2])}`));
  assert.equal(quadrants.size, 4, 'one per corner');
});

test('active: a flat ring of tiles round the cube\'s middle, all at one radius, evenly spaced', () => {
  const pieces = at('active', 0, 0);
  assert.ok(pieces.length >= 6);
  const r = Math.hypot(pieces[0]!.at[0], pieces[0]!.at[2]);
  assert.ok(r > HALF * 1.5, 'clear of the cube');
  for (const p of pieces) {
    assert.ok(p.yScale < 1, 'flat tiles');
    assert.ok(near(Math.hypot(p.at[0], p.at[2]), r, 1e-12));
    assert.ok(near(p.at[1], 0), 'at the cube\'s middle');
  }
});

test('idle: one flat tile beside the cube, at its foot', () => {
  const pieces = at('idle', 0, 0);
  assert.equal(pieces.length, 1);
  const [p] = pieces as [LivePiece];
  assert.ok(p.yScale < 1);
  assert.ok(Math.hypot(p.at[0], p.at[2]) > HALF * 1.5, 'beside, not under');
  assert.ok(p.at[1] < -HALF * 0.5, 'at the foot');
});

test('the three read apart by form: count, solidity and arrangement differ with colour removed', () => {
  const key = (pieces: LivePiece[]) => [pieces.length, pieces.every((p) => p.yScale === 1) ? 'cubes' : 'tiles', pieces.some((p) => p.at[1] > HALF) ? 'above' : 'level'].join('|');
  const keys = (['attention', 'active', 'idle'] as const).map((k) => key(at(k, 0, 0)));
  assert.equal(new Set(keys).size, 3, keys.join(' / '));
});

test('reduced motion: every mark is still, whatever the time', () => {
  for (const kind of ['attention', 'active', 'idle'] as const) assert.deepEqual(at(kind, 0.37, 0), at(kind, 4.1, 0), kind);
});

test('in motion: each mark moves, and repeats on its period', () => {
  for (const kind of ['attention', 'active', 'idle'] as const) {
    const T = LIVE_PERIOD[kind];
    const a = at(kind, 0.1 * T, 1, 0.3), b = at(kind, 0.35 * T, 1, 0.3), again = at(kind, 1.1 * T, 1, 0.3);
    assert.notDeepEqual(a, b, `${kind} moves`);
    a.forEach((p, i) => {
      p.at.forEach((v, j) => assert.ok(near(v, again[i]!.at[j]!, 1e-9), `${kind} repeats`));
      assert.ok(near(p.emission, again[i]!.emission, 1e-9));
    });
  }
});

test('attention pulses outward and brighter on the beat; idle breathes in brightness only', () => {
  const T = LIVE_PERIOD.attention;
  const crest = at('attention', 0.25 * T, 1), trough = at('attention', 0.75 * T, 1);
  assert.ok(Math.abs(crest[0]!.at[0]) > Math.abs(trough[0]!.at[0]) && crest[0]!.emission > trough[0]!.emission);
  const I = LIVE_PERIOD.idle;
  const up = at('idle', 0.25 * I, 1)[0]!, down = at('idle', 0.75 * I, 1)[0]!;
  assert.deepEqual(up.at, down.at);
  assert.ok(up.emission > down.emission);
});
