import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { traceCheck } from '../../src/trace/trace.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

const SPEC = `# Spec

| ID | Requirement |
|---|---|
| ABC-01 | one |
| **ABC-02** | two, citing ABC-01 in passing |
| \`ABC-SEC-01\` | three |
| ABC-SEC-02 | four |
| ABC-SEC-03 | five |
| ABC-NFR-01 | six |
| ABC-NFR-02 | seven |

A sentence naming ABC-99 is a citation, not a definition.
`;

const TRACE = `# Traceability

| Requirement | Ticket |
|---|---|
| ABC-01, ABC-02 | T-ABC-1…3 |
| ABC-SEC-01…03 | T-ABC-4 |
| ABC-NFR-* (all) | T-ABC-5 |
| EXT-10…70 | the other repository |
`;

const doc = (path: string, text: string) => ({ path, text });

test('every defined ID is traced, directly, in a range or by a family wildcard', () => {
  const result = traceCheck({ defs: [doc('spec.md', SPEC)], trace: doc('trace.md', TRACE), prefixes: ['ABC'], external: ['EXT'] });
  assert.equal(result.defined.length, 7);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.undefined, []);
});

test('ticket ids such as T-ABC-1 are not requirement ids', () => {
  const result = traceCheck({ defs: [doc('spec.md', SPEC)], trace: doc('trace.md', TRACE), prefixes: ['ABC'], external: ['EXT'] });
  assert.ok(!result.undefined.some((u) => u.id.startsWith('ABC-1')));
});

test('a defined ID absent from the trace is missing', () => {
  const trace = TRACE.replace('ABC-01, ABC-02', 'ABC-01');
  const result = traceCheck({ defs: [doc('spec.md', SPEC)], trace: doc('trace.md', trace), prefixes: ['ABC'], external: ['EXT'] });
  assert.deepEqual(result.missing, ['ABC-02']);
});

test('a planted undefined ID fails, in the trace or in a citing ticket; external families are not checked here', () => {
  const trace = `${TRACE}| ABC-SEC-09 | planted |\n`;
  const ticket = 'Requirements: ABC-01, ABC-NFR-07, EXT-55\n';
  const result = traceCheck({ defs: [doc('spec.md', SPEC)], trace: doc('trace.md', trace), prefixes: ['ABC'], external: ['EXT'], cite: [doc('ticket.md', ticket)] });
  assert.deepEqual(result.undefined.map((u) => `${u.id} ${u.where}`), ['ABC-SEC-09 trace.md:9', 'ABC-NFR-07 ticket.md:1']);
  const strict = traceCheck({ defs: [doc('spec.md', SPEC)], trace: doc('trace.md', TRACE), prefixes: ['ABC', 'EXT'] });
  assert.deepEqual(strict.undefined.map((u) => u.id), ['EXT-10', 'EXT-70'], 'a range is checked at its ends');
});

test('agentkit trace-check exits 0 when clean and 1 on a planted undefined ID', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'agentkit-trace-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'spec.md'), SPEC);
  writeFileSync(join(dir, 'trace.md'), TRACE);
  const run = () => spawnSync(process.execPath, [...NODE_FLAGS, CLI, 'trace-check', '--defs', join(dir, 'spec.md'), '--trace', join(dir, 'trace.md'), '--prefix', 'ABC', '--external', 'EXT'], { encoding: 'utf8' });
  let r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /trace-check: 7 defined, 0 missing, 0 undefined/);
  writeFileSync(join(dir, 'trace.md'), `${TRACE}| ABC-77 | planted |\n`);
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^undefined ABC-77 .*trace\.md:9$/m);
});
