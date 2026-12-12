import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA_NAMES, loadSchema, validateDocument } from '../../src/schema/schemas.ts';

const FIXTURES = join(dirname(dirname(dirname(fileURLToPath(import.meta.url)))), 'schema', 'fixtures');
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

test('the five schemas of MET §9–10 exist, each with a schema_version', () => {
  assert.deepEqual([...SCHEMA_NAMES].sort(), ['experiment', 'manifest', 'results', 'run-record', 'task']);
  for (const name of SCHEMA_NAMES) {
    const schema = loadSchema(name);
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema', name);
    assert.ok((schema.required as string[]).includes('schema_version'), name);
  }
});

for (const name of ['run-record', 'task', 'experiment', 'manifest', 'results']) {
  test(`${name}: every valid fixture validates`, () => {
    const dir = join(FIXTURES, name, 'valid');
    const files = readdirSync(dir);
    assert.ok(files.length > 0);
    for (const file of files) assert.deepEqual(validateDocument(name, read(join(dir, file))), [], file);
  });

  test(`${name}: every invalid fixture fails at its expected path`, () => {
    const dir = join(FIXTURES, name, 'invalid');
    const expected: Record<string, string> = read(join(dir, 'expected.json'));
    const files = readdirSync(dir).filter((f) => f !== 'expected.json');
    assert.deepEqual(files.sort(), Object.keys(expected).sort(), 'each invalid fixture names its expected path');
    for (const file of files) {
      const paths = validateDocument(name, read(join(dir, file))).map((e) => e.path);
      assert.ok(paths.includes(expected[file] as string), `${file}: expected ${expected[file]}, got ${JSON.stringify(paths)}`);
    }
  });
}

// MET-RUN-02, written out from the spec rather than read from the schema.
const PINS = [
  'run_id', 'experiment_id', 'arm', 'task_id', 'repetition', 'cohort', 'cache_mode', 'commits',
  'agentkit_version', 'opencode_version', 'profile_hash', 'model_sha256', 'runtime_build',
  'serving_profile_hash', 'sampling', 'preflight_id', 'host_snapshot',
];

test('a run record missing any MET-RUN-02 pin is rejected (TOK-NFR-01)', () => {
  const record = read(join(FIXTURES, 'run-record', 'valid', 'accepted.json'));
  for (const pin of PINS) {
    const pins = { ...record.pins };
    delete pins[pin];
    const paths = validateDocument('run-record', { ...record, pins }).map((e) => e.path);
    assert.ok(paths.includes(`/pins/${pin}`), `${pin}: ${JSON.stringify(paths)}`);
  }
  for (const repo of ['programme', 'inference', 'task']) {
    const commits = { ...record.pins.commits };
    delete commits[repo];
    const paths = validateDocument('run-record', { ...record, pins: { ...record.pins, commits } }).map((e) => e.path);
    assert.ok(paths.includes(`/pins/commits/${repo}`), repo);
  }
});

test('a run record must carry each of M01–M27, null only with an unavailable_reason', () => {
  const record = read(join(FIXTURES, 'run-record', 'valid', 'accepted.json'));
  for (let i = 1; i <= 27; i++) {
    const id = `M${String(i).padStart(2, '0')}`;
    const measurements = { ...record.measurements };
    delete measurements[id];
    assert.ok(validateDocument('run-record', { ...record, measurements }).some((e) => e.path === `/measurements/${id}`), id);
  }
  const silent = { ...record, measurements: { ...record.measurements, M07: { value: null, unit: 'tokens', source: 'none' } } };
  assert.ok(validateDocument('run-record', silent).some((e) => e.path === '/measurements/M07/unavailable_reason'));
});
