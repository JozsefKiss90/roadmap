/**
 * L2.3 block dial (spec revision 3, D9, ruling R1): the pure count maths, in plain Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { litCount, tierTally } from './dial.ts';

type Mock = { tools: { id: string; tier: string }[]; mock: { status: Record<string, string> } };
const data = mock as unknown as Mock;

test('the tally counts each tier\'s tools and implemented tools: the mock data (39 implemented of 864)', () => {
  const tally = tierTally(data.tools, (id) => data.mock.status[id] === 'implemented');
  const done = Object.fromEntries([...tally].map(([tier, t]) => [tier, t.done]));
  const total = Object.fromEntries([...tally].map(([tier, t]) => [tier, t.total]));
  assert.deepEqual(done, { T7: 3, T6: 9, T5: 10, T4: 0, T3: 11, T2: 0, T1: 6, T0: 0 });
  assert.deepEqual(total, { T7: 35, T6: 111, T5: 101, T4: 100, T3: 203, T2: 74, T1: 130, T0: 110 });
});

test('the tally on day 1 (#state=day1: every tool catalogued) has no implemented tool in any tier', () => {
  const tally = tierTally(data.tools, () => false);
  assert.equal(tally.size, 8);
  assert.ok([...tally.values()].every((t) => t.done === 0 && t.total > 0));
});

test('R1: the lit count follows the log lit-share scale (worked examples)', () => {
  // n = 10 blocks: round(10 × log(1 + 99·share) / log 100)
  assert.equal(litCount(10, 0, 100), 0, 'nothing implemented: no block lit');
  assert.equal(litCount(10, 5, 100), 4, '5 %: log(5.95)/log(100) = 0.387');
  assert.equal(litCount(10, 50, 100), 9, '50 %: log(50.5)/log(100) = 0.852');
  assert.equal(litCount(10, 100, 100), 10, 'all implemented: every block lit');
});

test('R1: a tier with any implemented tool shows at least one lit block', () => {
  assert.equal(litCount(10, 1, 1000), 1, '0.1 % rounds to 0 blocks, floored at 1');
  assert.equal(litCount(3, 1, 500), 1);
});

test('R1: no tool, or no block, lights nothing', () => {
  assert.equal(litCount(10, 0, 0), 0);
  assert.equal(litCount(0, 3, 10), 0);
});
