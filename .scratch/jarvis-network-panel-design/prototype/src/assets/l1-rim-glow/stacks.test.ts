/**
 * L1.4 tier stacks (spec revision 3, D9): where each implemented tool's cube goes, in plain Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RADII } from '../../layout/index.ts';
import { stackCubes } from './stacks.ts';

const SIZE = 0.075;
const MID = 1.2;

test('a tier with no implemented tool has no stack', () => {
  assert.deepEqual(stackCubes(0, MID, SIZE), []);
});

test('cubes stack six high, then start a second column (D9)', () => {
  const six = stackCubes(6, MID, SIZE);
  assert.deepEqual(six.map((c) => [c.column, c.row]), [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]);
  const eleven = stackCubes(11, MID, SIZE);
  assert.deepEqual(eleven.slice(6).map((c) => [c.column, c.row]), [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]]);
});

test('each cube stands at r halos[0] + 10 (502), on the floor and upward, its faces yawed to the radius', () => {
  const cubes = stackCubes(9, MID, SIZE);
  for (const c of cubes) {
    assert.ok(Math.abs(Math.hypot(c.at[0]!, c.at[2]!) - (RADII.halos[0] + 10) * 0.01) < 1e-9);
    assert.ok(Math.abs(c.yaw + c.a) < 1e-12, 'yaw is minus the angle');
  }
  const first = cubes.filter((c) => c.column === 0);
  assert.ok(first.every((c, i) => i === 0 || c.at[1]! > first[i - 1]!.at[1]!), 'each row above the last');
  assert.ok(first[0]!.at[1]! - SIZE / 2 >= 0, 'the bottom cube rests on the floor');
});

test('the two columns sit either side of the tier\'s mid angle', () => {
  const cubes = stackCubes(7, MID, SIZE);
  assert.ok(cubes[0]!.a < MID && cubes[6]!.a > MID);
  assert.ok(Math.abs((MID - cubes[0]!.a) - (cubes[6]!.a - MID)) < 1e-12);
});
