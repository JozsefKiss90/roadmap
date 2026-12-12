import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pairedBootstrap, summarise } from '../../src/analyse/stats.ts';

test('summary of 1..8 with a null: median 4.5, IQR 3.5, min 1, max 8', () => {
  assert.deepEqual(summarise([1, 2, 3, 4, 5, 6, 7, 8, null]), { median: 4.5, iqr: 3.5, min: 1, max: 8 });
  assert.deepEqual(summarise([null]), { median: null, iqr: null, min: null, max: null });
});

const pairs = [
  { control: [100, 104, 98, 110, 101], treatment: [70, 80, 66, 75, 90] },
  { control: [50, 55, 52, 49, 60], treatment: [40, 44, 39, 48, 41] },
];
const relative = (c: number[], t: number[]) => {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return (mean(c) - mean(t)) / mean(c);
};

test('the paired bootstrap is reproducible from its seed and moves with it', () => {
  const options = { iterations: 1000, seed: 42, level: 0.9 };
  const a = pairedBootstrap(pairs, relative, options);
  assert.deepEqual(pairedBootstrap(pairs, relative, options), a);
  assert.notDeepEqual(pairedBootstrap(pairs, relative, { ...options, seed: 43 }), a);
  // Both tasks improve by roughly 20-25%: the interval lies above zero and below the largest possible gain.
  assert.ok(a[0] > 0.1 && a[1] < 0.4, `${a}`);
});

test('with no difference between the arms, the 90% interval contains zero', () => {
  const same = [{ control: [10, 12, 11, 9, 13], treatment: [11, 10, 12, 13, 9] }];
  const [lo, hi] = pairedBootstrap(same, relative, { iterations: 1000, seed: 1, level: 0.9 });
  assert.ok(lo < 0 && hi > 0, `${lo} ${hi}`);
});
