import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFragment, writeFragment } from './fragment.ts';
import { resolveAsset } from '../registry.ts';

const voidBackdrop = resolveAsset('l0-void-backdrop');

test('an empty fragment gives the first state, the first view, the state theme, full motion and the high tier', () => {
  assert.deepEqual(readFragment('', voidBackdrop, { prefersReduced: false }), { state: 'dark', view: 'panel', theme: 'dark', reduced: false, tier: 'high' });
});

test('the fragment selects state and view; a state brings its theme unless the fragment names one', () => {
  assert.deepEqual(readFragment('#state=light&view=zenith', voidBackdrop, { prefersReduced: false }), { state: 'light', view: 'zenith', theme: 'light', reduced: false, tier: 'high' });
  assert.equal(readFragment('#state=light&theme=dark', voidBackdrop, { prefersReduced: false }).theme, 'dark');
});

test('reduced motion follows the reader unless the fragment says otherwise', () => {
  assert.equal(readFragment('', voidBackdrop, { prefersReduced: true }).reduced, true);
  assert.equal(readFragment('#reduced=0', voidBackdrop, { prefersReduced: true }).reduced, false);
  assert.equal(readFragment('#reduced=1&tier=low', voidBackdrop, { prefersReduced: false }).tier, 'low');
});

test('names the asset does not have fall back to the defaults', () => {
  const read = readFragment('#state=nope&view=nope&theme=sepia&tier=ultra', voidBackdrop, { prefersReduced: false });
  assert.deepEqual(read, { state: 'dark', view: 'panel', theme: 'dark', reduced: false, tier: 'high' });
});

test('what is written reads back the same', () => {
  const settings = { state: 'light', view: 'horizon', theme: 'dark', reduced: true, tier: 'low' } as const;
  assert.deepEqual(readFragment(writeFragment(settings), voidBackdrop, { prefersReduced: false }), settings);
});
