import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { checkAddOnly } from '../../src/schema/add-only.ts';
import { SCHEMA_DIR, loadSchema } from '../../src/schema/schemas.ts';

const v1 = {
  type: 'object',
  required: ['schema_version', 'id'],
  properties: {
    schema_version: { enum: [1] },
    id: { type: 'string' },
    outcome: { type: 'object', properties: { status: { enum: ['ok', 'failed'] }, note: { type: 'string' } } },
  },
};
const clone = () => structuredClone(v1) as any;
const rules = (old: object, next: object) => checkAddOnly(old, next).map((v) => `${v.rule} ${v.path}`);

test('adding an optional field with a raised schema_version is accepted', () => {
  const v2 = clone();
  v2.properties.schema_version.enum = [1, 2];
  v2.properties.outcome.properties.duration = { type: 'number' };
  assert.deepEqual(rules(v1, v2), []);
});

test('a field removal between schema versions is rejected', () => {
  const v2 = clone();
  v2.properties.schema_version.enum = [1, 2];
  delete v2.properties.outcome.properties.note;
  assert.deepEqual(rules(v1, v2), ['removed /properties/outcome/properties/note']);
});

test('a newly required field, a dropped enum value or a dropped type is rejected', () => {
  const v2 = clone();
  v2.properties.schema_version.enum = [1, 2];
  v2.required.push('outcome');
  v2.properties.outcome.properties.status.enum = ['ok'];
  v2.properties.id.type = 'integer';
  assert.deepEqual(rules(v1, v2).sort(), [
    'narrowed /properties/id/type',
    'narrowed /properties/outcome/properties/status/enum',
    'required /required/outcome',
  ]);
});

test('a change without a raised schema_version, or one that drops an old version, is rejected', () => {
  const same = clone();
  same.properties.extra = { type: 'string' };
  assert.deepEqual(rules(v1, same), ['version-not-raised /properties/schema_version']);
  const dropped = clone();
  dropped.properties.schema_version.enum = [2];
  assert.ok(rules(v1, dropped).includes('narrowed /properties/schema_version/enum'));
});

test('an unchanged schema passes', () => {
  assert.deepEqual(rules(v1, clone()), []);
});

test('every archived schema version is add-only against the current schema', () => {
  const history = join(SCHEMA_DIR, 'history');
  if (!existsSync(history)) return;
  for (const file of readdirSync(history).filter((f) => f.endsWith('.schema.json'))) {
    const name = file.replace(/\.v\d+\.schema\.json$/, '');
    assert.deepEqual(checkAddOnly(loadSchema(join(history, file)), loadSchema(name)), [], file);
  }
});
