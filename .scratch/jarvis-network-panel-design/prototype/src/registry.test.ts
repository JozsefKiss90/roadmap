import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPROVAL_STATUSES, REGISTRY, resolveAsset } from './registry.ts';

/** The asset list as the spec writes it: every table row that starts "| L<layer>.<n> <name> |". */
function specAssets(): { code: string; name: string }[] {
  const spec = readFileSync(new URL('../../spec.md', import.meta.url), 'utf8');
  return [...spec.matchAll(/^\| (L\d\.\d) ([a-z-]+) \|/gm)].map((match) => ({ code: match[1]!, name: match[2]! }));
}

test('the spec lists 48 assets, L0.1 to L9.5', () => {
  const assets = specAssets();
  assert.equal(assets.length, 48);
  assert.equal(assets[0]!.code, 'L0.1');
  assert.equal(assets.at(-1)!.code, 'L9.5');
});

test('every asset in the spec resolves through the registry, by code and by id', () => {
  for (const { code, name } of specAssets()) {
    const id = `l${code[1]}-${name}`;
    assert.equal(resolveAsset(code).id, id, code);
    assert.equal(resolveAsset(id).code, code, id);
  }
  assert.equal(REGISTRY.length, specAssets().length, 'no asset the spec does not list');
});

test('an unknown asset id does not resolve', () => {
  assert.throws(() => resolveAsset('l0-no-such-asset'), /no asset/i);
});

test('the void backdrop is built and in review, and not yet approved', () => {
  const record = resolveAsset('L0.1');
  assert.equal(record.id, 'l0-void-backdrop');
  assert.equal(record.layer, 0);
  assert.equal(record.status, 'in review');
  assert.equal(record.approvedVersion, null);
  assert.equal(typeof record.factory, 'function');
});

test('every record is consistent: a known status, a factory once built, an approved version only when approved', () => {
  for (const record of REGISTRY) {
    assert.ok(APPROVAL_STATUSES.includes(record.status), `${record.id}: ${record.status}`);
    if (record.status === 'not started') assert.equal(record.factory, null, `${record.id} has a factory but is not started`);
    else if (record.drawnBy === 'three') assert.equal(typeof record.factory, 'function', `${record.id} is ${record.status} but has no factory`);
    if (record.status === 'approved') assert.equal(record.approvedVersion, record.version, `${record.id} is approved at another version`);
    if (record.factory) assert.ok(record.states.length > 0, `${record.id} declares no preview state`);
  }
});
