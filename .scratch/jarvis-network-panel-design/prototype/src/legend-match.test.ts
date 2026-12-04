import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from './data/mock.json' with { type: 'json' };
import { isLegendKey, LEGEND_KINDS, LEGEND_STATUSES, legendLook, legendMatches, legendRecorder } from './legend-match.ts';

const data = mock as unknown as { tools: { id: string }[]; mock: { status: Record<string, string>; live: Record<string, string> } };
const CODE: Record<string, 0 | 1 | 2> = { catalogued: 0, implemented: 1, retired: 2 };
const LIVE: Record<string, 0 | 1 | 2 | 3> = { active: 1, idle: 2, attention: 3 };
const tools = data.tools.map((t) => ({
  id: t.id, kind: 'tool', node: { status: CODE[data.mock.status[t.id] ?? 'catalogued']!, live: LIVE[data.mock.live[t.id] ?? ''] ?? 0 },
}));
const count = (key: string) => tools.filter((t) => legendMatches(key, t)).length;

test('the legend has 5 kinds and 6 status entries (8 statuses: raised and faint share a line)', () => {
  assert.equal(LEGEND_KINDS.length, 5);
  assert.equal(LEGEND_STATUSES.length, 6);
  assert.ok(isLegendKey('tool') && isLegendKey('idle') && !isLegendKey('T3') && !isLegendKey('tool:autoresearch') && !isLegendKey(null));
});

test('each status matches exactly its tools in the mock data', () => {
  const by = (pred: (t: (typeof tools)[number]) => boolean) => tools.filter(pred).length;
  assert.equal(count('implemented'), by((t) => t.node.status === 1));
  assert.equal(count('catalogued'), by((t) => t.node.status === 0));
  assert.equal(count('retired'), by((t) => t.node.status === 2));
  assert.equal(count('implemented') + count('catalogued') + count('retired'), tools.length);
  assert.equal(count('attention'), by((t) => t.node.status === 1 && t.node.live === 3));
  assert.equal(count('active'), by((t) => t.node.status === 1 && t.node.live === 1));
  assert.equal(count('idle'), by((t) => t.node.status === 1 && t.node.live === 2));
  assert.equal(count('tool'), tools.length);
  assert.equal(count('need'), 0);
});

test('kinds match their own kind, an element its id, an asset its code', () => {
  assert.ok(legendMatches('need', { id: 'n1', kind: 'need' }));
  assert.ok(!legendMatches('tool', { id: 'n1', kind: 'need' }));
  assert.ok(!legendMatches('implemented', { id: 'n1', kind: 'need', node: { status: 1, live: 0 } }), 'a served need is not an implemented tool');
  assert.ok(legendMatches('L5.2', { id: 'n1', kind: 'need', code: 'L5.2' }));
  assert.ok(legendMatches('n1', { id: 'n1', kind: 'need' }));
  assert.ok(!legendMatches('tier', { id: 'notes', kind: null }), 'the notes wedge is no tier');
});

test('hover highlights the matches and recedes the rest; isolate sends the rest away', () => {
  const star = { id: 't', kind: 'tool', node: { status: 1 as const, live: 0 as const } };
  const need = { id: 'n', kind: 'need' };
  assert.deepEqual(legendLook({}, star), { lit: false, level: 0 });
  assert.deepEqual(legendLook({ hover: 'tool' }, star), { lit: true, level: 0 });
  assert.deepEqual(legendLook({ hover: 'tool' }, need), { lit: false, level: 1 });
  assert.deepEqual(legendLook({ isolate: 'tool' }, need), { lit: false, level: 2 });
  assert.deepEqual(legendLook({ isolate: 'tool' }, star), { lit: false, level: 0 });
  assert.deepEqual(legendLook({ hover: 'need', isolate: 'tool' }, need), { lit: true, level: 0 }, 'hovering another entry previews it');
  assert.deepEqual(legendLook({ hover: 'retired', isolate: 'tool' }, star), { lit: false, level: 1 });
  assert.deepEqual(legendLook({ hover: 'retired', isolate: 'need' }, star), { lit: false, level: 2 });
  assert.deepEqual(legendLook({ hover: 't' }, need), { lit: false, level: 0 }, 'a node hover is no legend hover');
});

test('the recorder reports the last finished frame', () => {
  const rec = legendRecorder();
  rec.begin();
  rec.note('a', { lit: true, level: 0 });
  rec.note('b', { lit: false, level: 1 });
  rec.note('c', { lit: false, level: 2 });
  rec.note('d', { lit: false, level: 0 });
  rec.end();
  rec.begin();
  rec.note('a', { lit: false, level: 2 });
  assert.deepEqual(rec.report(), { lit: ['a'], receded: ['b'], isolated: ['c'] });
});
