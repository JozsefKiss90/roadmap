import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPROVAL_STATUSES, REGISTRY, resolveAsset } from './registry.ts';

/** Every asset table row of the spec ("| L<layer>.<n> <name> |"), and whether the owner removed it. */
function specRows(): { code: string; name: string; removed: boolean }[] {
  const spec = readFileSync(new URL('../../spec.md', import.meta.url), 'utf8');
  return [...spec.matchAll(/^\| (L\d\.\d) ([a-z-]+) \|.*$/gm)].map((match) => ({ code: match[1]!, name: match[2]!, removed: /Removed by the owner/.test(match[0]) }));
}

/** The asset list as the spec writes it, less the rows the owner removed. */
function specAssets(): { code: string; name: string }[] {
  return specRows().filter((row) => !row.removed);
}

test('the spec lists 48 assets, L0.1 to L9.5; the owner removed one (L1.1), leaving 47', () => {
  const rows = specRows();
  assert.equal(rows.length, 48);
  assert.equal(rows[0]!.code, 'L0.1');
  assert.equal(rows.at(-1)!.code, 'L9.5');
  assert.deepEqual(rows.filter((row) => row.removed).map((row) => row.code), ['L1.1']);
  assert.equal(specAssets().length, 47);
});

test('a removed asset does not resolve', () => {
  for (const row of specRows().filter((r) => r.removed)) assert.throws(() => resolveAsset(row.code), /no asset/i, row.code);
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

test('the void backdrop is built and approved by the owner at v1 (2026-12-04)', () => {
  const record = resolveAsset('L0.1');
  assert.equal(record.id, 'l0-void-backdrop');
  assert.equal(record.layer, 0);
  assert.equal(record.status, 'approved');
  assert.equal(record.approvedVersion, 'v1');
  assert.equal(typeof record.factory, 'function');
});

test('the owner sent the tool star (with the looks its shader draws) to v2 and approved v2 (2026-12-04)', () => {
  for (const code of ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4']) {
    const record = resolveAsset(code);
    assert.equal(record.version, 'v2', code);
    assert.equal(record.status, 'approved', code);
    assert.equal(record.approvedVersion, 'v2', code);
  }
});

/** The owner's three adjustments before ticket 19 closes (2026-12-04): new versions, in review, until the owner approves. */
const ADJUSTED: Record<string, string> = { 'L4.1': 'v2', 'L5.3': 'v2', 'L2.1': 'v3', 'L5.4': 'v3', 'L1.4': 'v2' };

test("the owner's ticket 19 adjustments (gems, invisible tier plates, the obsidian arch) are new versions, in review until approved", () => {
  for (const [code, version] of Object.entries(ADJUSTED)) {
    const record = resolveAsset(code);
    assert.equal(record.version, version, code);
    assert.ok(record.status === 'in review' || (record.status === 'approved' && record.approvedVersion === version), `${code}: ${record.status}`);
    if (record.status === 'in review') assert.equal(record.approvedVersion, null, code);
  }
});

test('every other 3D asset and every effect is approved at its version: no stand-in is left but the adjusted ones', () => {
  for (const record of REGISTRY.filter((r) => r.drawnBy !== 'dom' && !(r.code in ADJUSTED))) {
    assert.equal(record.status, 'approved', record.id);
    assert.equal(record.approvedVersion, record.version, record.id);
  }
});

test('every DOM overlay has a record, approved by the owner at v1 (2026-12-04)', () => {
  const overlays = REGISTRY.filter((r) => r.drawnBy === 'dom');
  assert.deepEqual(overlays.map((r) => r.code), ['L2.4', 'L2.5', 'L8.3', 'L8.4', 'L8.5', 'L8.6', 'L8.7', 'L8.8']);
  for (const record of overlays) {
    assert.equal(record.version, 'v1', record.id);
    assert.equal(record.status, 'approved', record.id);
    assert.equal(record.approvedVersion, 'v1', record.id);
    assert.equal(record.factory, null, record.id);
  }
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
