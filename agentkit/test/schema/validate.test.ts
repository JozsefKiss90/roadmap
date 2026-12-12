import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/schema/validate.ts';

const schema = {
  type: 'object',
  required: ['id', 'n'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', pattern: '^[a-z]+$' },
    n: { type: 'integer', minimum: 1 },
    tags: { type: 'array', items: { enum: ['a', 'b'] } },
  },
};

test('a document that meets the schema has no errors', () => {
  assert.deepEqual(validate(schema, { id: 'abc', n: 2, tags: ['a'] }), []);
});

test('each error names the instance path that failed', () => {
  const errors = validate(schema, { id: 'ABC', n: 0, tags: ['c'], extra: true });
  assert.deepEqual(errors.map((e) => e.path).sort(), ['/extra', '/id', '/n', '/tags/0'].sort());
});

test('a missing required property is reported at the parent path, naming the property', () => {
  const errors = validate(schema, { n: 1 });
  assert.equal(errors.length, 1);
  assert.equal(errors[0]?.path, '/id');
  assert.match(errors[0]?.message ?? '', /required/);
});

test('a required property is present only if the object itself has it', () => {
  const errors = validate({ type: 'object', required: ['toString'] }, {});
  assert.deepEqual(errors.map((e) => e.path), ['/toString']);
});
