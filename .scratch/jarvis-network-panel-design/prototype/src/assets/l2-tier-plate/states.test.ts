import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tierLight, wedgeLook } from './states.ts';

const WEDGES = ['T0', 'T1', 'T2', 'notes'];
const looks = (state: { hover?: string | null; focus?: string | null }) => WEDGES.map((id) => wedgeLook(id, state, WEDGES));

test('with no hover and no focus every wedge is idle', () => {
  assert.deepEqual(looks({}), ['idle', 'idle', 'idle', 'idle']);
  assert.deepEqual(looks({ hover: null, focus: null }), ['idle', 'idle', 'idle', 'idle']);
});

test('a hovered tier is hover; the rest stay idle', () => {
  assert.deepEqual(looks({ hover: 'T1' }), ['idle', 'hover', 'idle', 'idle']);
});

test('a focused tier is focused and every other wedge, the notes wedge too, is dimmed, unless hovered', () => {
  assert.deepEqual(looks({ focus: 'T2', hover: 'T0' }), ['hover', 'dimmed', 'focused', 'dimmed']);
});

test('focus wins over hover on the same tier', () => {
  assert.deepEqual(looks({ focus: 'T1', hover: 'T1' }), ['dimmed', 'focused', 'dimmed', 'dimmed']);
});

test('[designed: 34] a focused tier is fully lit, a hovered one part way, an idle or dimmed one not at all', () => {
  assert.equal(tierLight('focused'), 1);
  assert.ok(tierLight('hover') > 0 && tierLight('hover') < 1);
  assert.equal(tierLight('idle'), 0);
  assert.equal(tierLight('dimmed'), 0);
});

test('a node id in hover or focus (a star, a cluster) neither lights nor dims a wedge', () => {
  assert.deepEqual(looks({ focus: 'tool:obsidian', hover: 'cluster:x' }), ['idle', 'idle', 'idle', 'idle']);
});
