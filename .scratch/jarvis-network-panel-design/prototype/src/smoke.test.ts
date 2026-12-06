import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from './data/mock.json' with { type: 'json' };

test('mock dataset loads in plain Node', () => {
  assert.ok(Array.isArray((mock as { tools: unknown[] }).tools));
});

// Spec revision 3, D13 (ticket 40): once the composed real panel matched the frame, the S0 scaffold went.
test('the S0 direction scaffold is removed: no #direction=s0 mode, no S0 drawings, no Direction option', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const here = (p: string) => new URL(p, import.meta.url);
  assert.equal(existsSync(here('./direction-s0/')), false, 'src/direction-s0/ is gone');
  assert.equal(existsSync(here('./look/direction-s0.ts')), false, 'src/look/direction-s0.ts is gone');
  const main = readFileSync(here('./meta/main.ts'), 'utf8');
  const compose = readFileSync(here('./meta/compose.ts'), 'utf8');
  const panel = readFileSync(here('./meta/panel.ts'), 'utf8');
  assert.doesNotMatch(main, /direction|s0Label/i, 'main.ts reads no direction fragment');
  assert.doesNotMatch(compose, /\bDirection\b|direction\?/, 'composeScene takes no Direction option');
  assert.doesNotMatch(panel, /\bDirection\b|direction\?/, 'the panel takes no direction');
});
