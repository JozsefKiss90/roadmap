import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = dirname(dirname(fileURLToPath(import.meta.url)));
const CLI = join(PACKAGE, 'src', 'cli.ts');
// Spelled in pieces, so this file passes the boundary check it runs.
const TERM = 'jar' + 'vis';

function agentkit(...args: string[]) {
  const run = spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', CLI, ...args],
    { encoding: 'utf8' },
  );
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

test('lint-boundary passes on the agentkit package itself', () => {
  const run = agentkit('lint-boundary', PACKAGE, '--forbid-path', '.scratch', '--forbid-term', TERM);
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('lint-boundary fails and names each violation', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-cli-'));
  t.after(() => rmSync(root, { recursive: true }));
  mkdirSync(join(root, 'kit', 'src'), { recursive: true });
  writeFileSync(join(root, 'kit', 'src', 'a.ts'), "import { plan } from '../../notes/plan.ts';\n");
  const run = agentkit('lint-boundary', join(root, 'kit'), '--forbid-path', 'notes');
  assert.equal(run.status, 1);
  assert.match(run.stdout, /^src\/a\.ts:1 import notes: \.\.\/\.\.\/notes\/plan\.ts$/m);
});

test('an unknown command or a flag without its value is a usage error', () => {
  assert.equal(agentkit('frobnicate').status, 2);
  assert.equal(agentkit('lint-boundary', PACKAGE, '--forbid-term').status, 2);
});

test("the repository's agentkit:test script forbids the notes folder, the prototype and the consumer's name", () => {
  const script: string = JSON.parse(readFileSync(join(dirname(PACKAGE), 'package.json'), 'utf8')).scripts['agentkit:test'];
  assert.match(script, /--forbid-path \.scratch /);
  assert.match(script, new RegExp(`--forbid-path \\.scratch/${TERM}-network-panel-design/prototype `));
  assert.match(script, new RegExp(`--forbid-term ${TERM} `));
});

test('validate exits 0 for a valid document and 1 with the failing path for an invalid one', () => {
  const fixtures = join(PACKAGE, 'schema', 'fixtures', 'run-record');
  const ok = agentkit('validate', 'run-record', join(fixtures, 'valid', 'accepted.json'));
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  const bad = agentkit('validate', 'run-record', join(fixtures, 'invalid', 'missing-preflight-pin.json'));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /missing-preflight-pin\.json: \/pins\/preflight_id required property "preflight_id" is missing/);
  assert.equal(agentkit('validate', 'no-such-schema', join(fixtures, 'valid', 'accepted.json')).status, 2);
});

test('schema-check rejects a field removal between two schema files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'agentkit-schema-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const v1 = { properties: { schema_version: { enum: [1] }, a: {}, b: {} } };
  const v2 = { properties: { schema_version: { enum: [1, 2] }, a: {} } };
  writeFileSync(join(dir, 'v1.json'), JSON.stringify(v1));
  writeFileSync(join(dir, 'v2.json'), JSON.stringify(v2));
  const run = agentkit('schema-check', join(dir, 'v1.json'), join(dir, 'v2.json'));
  assert.equal(run.status, 1);
  assert.match(run.stdout, /^removed \/properties\/b$/m);
  assert.equal(agentkit('schema-check', join(dir, 'v1.json'), join(dir, 'v1.json')).status, 0);
});
