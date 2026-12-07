// L5.2: a need is served exactly when an implemented tool serves it in the mock data. The rule is
// derived from the data's `serves` edges and checked three ways: against a brute-force reading of
// the edges, against the meta prototype's scene state (context.ts), and against what the factory
// draws for the mock scene state. Then the wire octahedron's form (spec revision 3, D10) and the
// served-state mapping `[designed: 37]`: served brighter, and with a core an unserved need lacks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../../data/mock.json' with { type: 'json' };
import { look } from '../../look/index.ts';
import { metaContext, type MetaData } from '../../meta/context.ts';
import { createNeedGlyph, type DrawnNeed } from './factory.ts';
import { MOCK_NEEDS, SERVED } from './demo.ts';
import { needCoreSegments, needStyle, octahedronSegments, servedNeeds } from './form.ts';
import own from '../../look/assets/l5-need-glyph.ts';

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

test('the factory draws a need served exactly when it is served (mock scene state)', () => {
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

test('the octahedron: 12 edges, its four equator corners at the half-size, its apexes at the half-height', () => {
  const at = [1, 0.1, -2] as const;
  const segs = octahedronSegments(at, 0.035, 0.049);
  assert.equal(segs.length, 12);
  const points = segs.flatMap(([a, b]) => [a, b]);
  const key = (p: readonly number[]) => p.map((v) => v.toFixed(6)).join(',');
  const distinct = new Map(points.map((p) => [key(p), p]));
  assert.equal(distinct.size, 6, 'six vertices');
  const ys = [...distinct.values()].map((p) => p[1]! - at[1]).sort((x, y) => x - y);
  assert.ok(Math.abs(ys[0]! + 0.049) < 1e-9 && Math.abs(ys[5]! - 0.049) < 1e-9, 'apexes at ±0.049');
  for (const y of ys.slice(1, 5)) assert.ok(Math.abs(y) < 1e-9, 'the equator at the centre height');
  // every vertex has degree 4: a closed octahedron, each edge drawn once
  const degree = new Map<string, number>();
  for (const p of points) degree.set(key(p), (degree.get(key(p)) ?? 0) + 1);
  assert.ok([...degree.values()].every((d) => d === 4));
});

test('the core: three axes through the centre, grown by the fill; none when hollow', () => {
  const at = [0, 0, 0] as const;
  const full = needCoreSegments(at, 0.035, 0.049, 1, 0.6);
  assert.equal(full.length, 3);
  for (const [a, b] of full) {
    assert.ok(Math.abs((a[0]! + b[0]!) / 2) < 1e-9 && Math.abs((a[1]! + b[1]!) / 2) < 1e-9 && Math.abs((a[2]! + b[2]!) / 2) < 1e-9, 'centred');
  }
  const vertical = full.find(([a, b]) => a[0] === b[0] && a[2] === b[2])!;
  assert.ok(Math.abs(vertical[1][1]! - vertical[0][1]!) - 2 * 0.049 * 0.6 < 1e-9);
  const half = needCoreSegments(at, 0.035, 0.049, 0.5, 0.6);
  const len = (s: readonly (readonly number[])[]) => Math.hypot(s[1]![0]! - s[0]![0]!, s[1]![1]! - s[0]![1]!, s[1]![2]! - s[0]![2]!);
  assert.ok(Math.abs(len(half[0]!) - len(full[0]!) / 2) < 1e-9);
  assert.ok(needCoreSegments(at, 0.035, 0.049, 0, 0.6).every((s) => len(s) === 0));
});

test('served-state mapping [designed: 37]: served is brighter, has a halo and a core; unserved has neither', () => {
  const P = own.params;
  const served = needStyle(1, false, 0, P), hollow = needStyle(0, false, 0, P);
  assert.ok(served.alpha > hollow.alpha, `wire ${served.alpha} > ${hollow.alpha}`);
  assert.ok(served.haloAlpha > 0 && hollow.haloAlpha === 0, 'only the served wire glows');
  assert.ok(served.coreAlpha > 0 && hollow.coreAlpha === 0, 'only the served need has a core: distinct without colour');
  // the frame's need wire was 1 px at 0.9 (D4); the owner's recolour (2026-12-07) draws it at 1.2 px and 0.97, inside D4's ranges
  assert.equal(served.widthPx, 1.2);
  assert.equal(served.alpha, 0.97);
  // halfway through filling it is between the two
  const mid = needStyle(0.5, false, 0, P);
  assert.ok(mid.alpha > hollow.alpha && mid.alpha < served.alpha);
  // hover or focus lifts it; the legend recedes (level 1) and dims (level 2) it
  assert.ok(needStyle(0, true, 0, P).alpha > hollow.alpha && needStyle(1, true, 0, P).alpha >= served.alpha);
  assert.ok(needStyle(1, false, 1, P).alpha < served.alpha && needStyle(1, false, 2, P).alpha < needStyle(1, false, 1, P).alpha);
});
