// L5.2: a need is filled exactly when an implemented tool serves it in the mock data. The rule is
// derived from the data's `serves` edges and checked three ways: against a brute-force reading of
// the edges, against the meta prototype's scene state (context.ts), and against what the factory
// draws for the mock scene state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { look } from '../../look/index.ts';
import { metaContext, type MetaData } from '../../meta/context.ts';
import { createNeedGlyph, type DrawnNeed } from './factory.ts';
import { MOCK_NEEDS, SERVED } from './demo.ts';
import { servedNeeds } from './form.ts';

const data = mock as unknown as MetaData;

test('servedNeeds: a need is served exactly when a serves edge comes from an implemented tool', () => {
  for (const need of data.needs) {
    const byHand = data.edges.some((e) => e.k === 'serves' && e.t === need.id && data.mock.status[e.s] === 'implemented');
    assert.equal(SERVED.has(need.id), byHand, need.id);
  }
  // the mock data has both kinds, so the rule is not vacuous
  assert.ok(SERVED.size > 0 && SERVED.size < data.needs.length, `${SERVED.size} of ${data.needs.length} served`);
  // a tool that serves but is not implemented fills nothing; with nothing implemented, nothing is served
  assert.equal(servedNeeds(data, () => false).size, 0);
});

test('the meta prototype scene state gives a need status 1 exactly when it is served', () => {
  const ctx = metaContext(data);
  const mockNodes = ctx.sceneNodes('mock', 'dim', '');
  for (const need of data.needs) assert.equal(mockNodes[need.id]!.status === 1, SERVED.has(need.id), need.id);
  const day1 = ctx.sceneNodes('day1', 'dim', '');
  assert.ok(data.needs.every((n) => day1[n.id]!.status === 0), 'day one: nothing is implemented, every need is hollow');
});

test('the factory draws a need filled exactly when it is served (mock scene state)', () => {
  const ctx = metaContext(data);
  const nodes = ctx.sceneNodes('mock', 'dim', '');
  const handle = createNeedGlyph({ theme: 'dark', needs: MOCK_NEEDS.map(({ id, a, r, spread }) => ({ id, a, r, spread })) }, look);
  handle.update(1 / 60, { reduced: true, tier: 'high', nodes });
  const formOf = handle.group.userData.formOf as (id: string) => DrawnNeed;
  for (const need of data.needs) {
    const d = formOf(need.id);
    assert.equal(d.served, SERVED.has(need.id), need.id);
    assert.equal(d.fill, SERVED.has(need.id) ? 1 : 0, need.id);
  }
  // ... and without a scene state, from each place's `served`
  const plain = createNeedGlyph({ theme: 'dark', needs: MOCK_NEEDS }, look);
  plain.update(1 / 60, { reduced: true, tier: 'high' });
  for (const need of MOCK_NEEDS) assert.equal((plain.group.userData.formOf as (id: string) => DrawnNeed)(need.id).fill, need.served ? 1 : 0);
  handle.dispose();
  plain.dispose();
});
