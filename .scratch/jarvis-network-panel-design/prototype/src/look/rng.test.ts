/** The seeded noise (rng.ts, spec revision 3 D3): the same seed, the same sequence, spread over [0, 1). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from './rng.ts';

const take = (seed: string, n: number) => { const r = rng(seed); return Array.from({ length: n }, () => r()); };

test('rng is deterministic: the same seed gives the same sequence, another seed another', () => {
  assert.deepEqual(take('orbit-halo', 64), take('orbit-halo', 64));
  assert.notDeepEqual(take('orbit-halo', 64), take('orbit-halo ', 64));
  assert.notDeepEqual(take('a', 8), take('b', 8));
});

test('rng draws lie in [0, 1) and spread evenly', () => {
  const values = take('spread', 4000);
  assert.ok(values.every((v) => v >= 0 && v < 1));
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.02, `mean ${mean}`);
  for (let d = 0; d < 10; d += 1) {
    const held = values.filter((v) => Math.floor(v * 10) === d).length;
    assert.ok(held > 320 && held < 480, `decile ${d} holds ${held} of 4000`);
  }
});
