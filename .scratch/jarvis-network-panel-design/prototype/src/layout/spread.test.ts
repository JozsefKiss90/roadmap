// The y-spread of crowded free elements (stars, needs, free notes) on the mock dataset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../data/mock.json' with { type: 'json' };
import {
  galaxyLayout, freeElements, ySpread, constellations, freeNotePositions,
  SPREAD_MAX, LIFT, STAR_Y, NEED_Y, S, type MockData, type NodeStatus, type FreeElement,
} from './index.ts';

const data = mock as unknown as MockData & { mock: { status: Record<string, string> } };
const layout = galaxyLayout(data);
const STATUS: Record<string, NodeStatus> = { implemented: 1, retired: 2 };
const statusOf = (id: string): NodeStatus => STATUS[data.mock.status[id] ?? ''] ?? 0;
const notes = freeNotePositions(['note:a', 'note:b', 'note:c', 'note:d'], layout);
const elements = freeElements(data, layout, statusOf, notes);

// angle and radius read back from the world position, so nothing planar can hide
const TAU = 2 * Math.PI;
const planar = (e: FreeElement) => ({
  a: ((Math.atan2(e.world[0], -e.world[2]) % TAU) + TAU) % TAU,
  r: Math.hypot(e.world[0], e.world[2]) / S,
});
const EPS = 1e-9;

test('every star, need and free note is a free element', () => {
  assert.equal(elements.filter((e) => e.kind === 'tool').length, 850);
  assert.equal(elements.filter((e) => e.kind === 'need').length, 33);
  assert.equal(elements.filter((e) => e.kind === 'note').length, 4);
});

test('the y-spread is bounded by SPREAD_MAX and never sinks below the resting height', () => {
  assert.ok(SPREAD_MAX > 0 && SPREAD_MAX < LIFT - STAR_Y, 'a spread catalogued star stays below a raised one');
  for (const e of elements) {
    assert.ok(e.spread >= 0 && e.spread <= SPREAD_MAX, `${e.id}: ${e.spread}`);
    assert.equal(e.world[1], e.base + e.spread, e.id);
  }
});

test('crowded elements spread, lonely ones stay on their plane', () => {
  assert.ok(elements.filter((e) => e.spread > SPREAD_MAX / 4).length > 50, 'the mock dataset has crowded stars that spread');
  const lone = ySpread([{ id: 'tool:lone', a: 1, r: 200 }, { id: 'tool:far', a: 4, r: 300 }]);
  assert.deepEqual(lone, [0, 0]);
});

test('the spread scales with local crowding', () => {
  const crowd = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i ? `tool:n${i}` : 'tool:probe', a: 1 + i * 1e-3, r: 200 }));
  const few = ySpread(crowd(3))[0]!, many = ySpread(crowd(12))[0]!;
  assert.ok(many > few && few > 0, `few ${few}, many ${many}`);
});

test('the same data always gives the same spread, whatever the order', () => {
  const again = freeElements(data, layout, statusOf, notes);
  assert.deepEqual(again, elements);
  const input = elements.map(({ id, a, r }) => ({ id, a, r }));
  const reversed = ySpread([...input].reverse()).reverse();
  assert.deepEqual(reversed, ySpread(input));
});

test('the spread never moves an element out of its constellation arc or radial band', () => {
  const bounds = constellations(data, layout);
  for (const e of elements) {
    const c = bounds[e.constellation]!;
    const { a, r } = planar(e);
    assert.ok(a >= c.a0 - EPS && a <= c.a1 + EPS, `${e.id} angle ${a} outside ${c.id} [${c.a0}, ${c.a1}]`);
    assert.ok(r >= c.r0 - EPS && r <= c.r1 + EPS, `${e.id} radius ${r} outside ${c.id} [${c.r0}, ${c.r1}]`);
    assert.ok(Math.abs(a - e.a) < 1e-9 && Math.abs(r - e.r) < 1e-9, `${e.id} moved in the plane`);
  }
});

test('the raised lift and the spread add, and the star stays inside its arc and band', () => {
  const bounds = constellations(data, layout);
  const raised = elements.filter((e) => e.kind === 'tool' && statusOf(e.id) === 1);
  assert.equal(raised.length, 39);
  for (const e of raised) {
    assert.equal(e.base, LIFT);
    assert.equal(e.world[1], LIFT + e.spread);
    assert.ok(e.world[1] <= LIFT + SPREAD_MAX);
    const c = bounds[e.constellation]!, { a, r } = planar(e);
    assert.ok(a >= c.a0 - EPS && a <= c.a1 + EPS && r >= c.r0 - EPS && r <= c.r1 + EPS, e.id);
  }
  for (const e of elements.filter((x) => x.kind === 'need')) assert.equal(e.base, NEED_Y);
});
