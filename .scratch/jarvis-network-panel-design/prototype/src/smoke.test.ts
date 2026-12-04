import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from './data/mock.json' with { type: 'json' };

test('mock dataset loads in plain Node', () => {
  assert.ok(Array.isArray((mock as { tools: unknown[] }).tools));
});
