import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CollectRefused, captureRun, rebuildRunRecord } from '../../src/collect/record.ts';
import { validateDocument } from '../../src/schema/schemas.ts';
import { LOCAL_REASONING, makeOpenCodeDb, STANDARD } from './opencode-db.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const FIXTURE = join(PACKAGE, 'test', 'fixtures', 'collect-run');
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

/** A writable copy of the recorded run folder. */
function copyFixture(t: { after: (fn: () => void) => void }): string {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-collect-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const runDir = join(root, 'exp1-t1-control-r1');
  cpSync(join(FIXTURE, 'raw'), join(runDir, 'raw'), { recursive: true });
  return runDir;
}

const value = (record: { measurements: Record<string, { value: unknown }> }, id: string) => record.measurements[id]?.value;

test('the rebuilt record is valid and every M-metric has a value or an unavailable_reason', (t) => {
  const { record, errors } = rebuildRunRecord(join(copyFixture(t), 'raw'));
  assert.deepEqual(errors, []);
  assert.deepEqual(validateDocument('run-record', record), []);
  for (let i = 1; i <= 27; i++) {
    const m = (record.measurements as Record<string, { value: unknown; source: string; unavailable_reason?: string }>)[`M${String(i).padStart(2, '0')}`];
    assert.ok(m, `M${i} present`);
    assert.ok(m.value !== null || (m.unavailable_reason ?? '').length > 0, `M${i} has a value or a reason`);
    assert.ok(m.source.length > 0);
  }
});

test('token metrics come from the ledger rows inside the run window; the DB fills what the ledger cannot', (t) => {
  const { record } = rebuildRunRecord(join(copyFixture(t), 'raw'));
  // Ledger rows at 10:00:10, 10:01:00 and 10:03:00 (llama-main) and 10:02:00 (llama-aux); 09:59:00 is before the run.
  assert.equal(value(record, 'M06'), 450); // 100 + 200 + 50 + 100, all services
  assert.equal(value(record, 'M08'), 1700); // 1000 + 400 + 300, primary service
  assert.equal(value(record, 'M09'), 2800); // 0 + 1100 + 1700
  assert.equal(value(record, 'M10'), 4500); // 1000 + 1500 + 2000
  assert.equal(value(record, 'M14'), '300/50'); // the secondary service's input/output
  assert.equal(value(record, 'M16'), 3);
  assert.equal(value(record, 'M19'), 2000);
  assert.equal(value(record, 'M26'), 1000); // the first primary request
  assert.equal(value(record, 'M27'), 19.4); // (1000/500 + 100/25) + (400/500 + 200/25) + (300/500 + 100/25)
  assert.equal(value(record, 'M07'), 13); // DB reasoning 5 + 8 + 0
  assert.equal(value(record, 'M12'), 42); // captured tokeniser count
  assert.equal(value(record, 'M13'), '2000/100/1'); // compaction input (300 + 1700 cached) / output / count
  assert.equal(value(record, 'M17'), '3/1'); // three tool calls, one failed
  assert.equal(value(record, 'M11'), null);
});

test('resource metrics come from the sampler; evaluator and runner metrics are carried over', (t) => {
  const { record } = rebuildRunRecord(join(copyFixture(t), 'raw'));
  assert.equal(value(record, 'M20'), '27917287424/12884901888'); // 64 GiB - 38 GiB available; 12 GiB VRAM
  assert.equal(value(record, 'M21'), '28/60'); // median primary decode t/s; CPU busy 600 of 1000 jiffies
  assert.equal(value(record, 'M25'), 150); // 0.5 s x 150 W + 0.5 s x 150 W
  assert.equal(value(record, 'M01'), '3/3');
  assert.equal(value(record, 'M02'), true);
  assert.equal(value(record, 'M04'), 300);
  assert.equal(value(record, 'M24'), 0);
  assert.deepEqual(record.outcome, { status: 'accepted', failure_reason: null, visual_review: 'n/a' });
});

test('measured tokens and tool claims are kept apart (MET-RUN-06)', (t) => {
  const { record } = rebuildRunRecord(join(copyFixture(t), 'raw'));
  const claims = record.secondary_evidence as { tool: string; claim: string }[];
  assert.deepEqual(claims.map((c) => `${c.tool}: ${c.claim}`), ['opencode: session cost']);
  for (const id of ['M06', 'M08', 'M09', 'M10']) assert.match((record.measurements as Record<string, { source: string }>)[id]?.source ?? '', /ledger/);
});

test('ledger and OpenCode DB reconcile within 2% on the fixture, and a wider gap is flagged (MET-ACC-03)', (t) => {
  const runDir = copyFixture(t);
  const { record } = rebuildRunRecord(join(runDir, 'raw'));
  // Generated: ledger 400 against DB 95 + 198 + 100 = 393 (1.75%). Input: 4500 against 1000 + 1500 + 2000.
  assert.deepEqual(record.reconciliation, {
    tolerance: 0.02,
    generated: { ledger: 400, opencode: 393, difference: 0.0175, flagged: false },
    input: { ledger: 4500, opencode: 4500, difference: 0, flagged: false },
    flagged: false,
  });
  makeOpenCodeDb(join(runDir, 'raw', 'opencode.db'), {
    ...STANDARD,
    messages: STANDARD.messages.map((m) => (m.tokens ? { ...m, tokens: { ...m.tokens, output: m.tokens.output - 10 } } : m)),
  });
  const wider = rebuildRunRecord(join(runDir, 'raw')).record.reconciliation as { flagged: boolean; generated: { difference: number } };
  assert.equal(wider.flagged, true); // 363 against 400
  assert.equal(wider.generated.difference, 0.0925);
});

test('a missing pin makes the record incomplete, and nothing is written', (t) => {
  const runDir = copyFixture(t);
  const runner = JSON.parse(readFileSync(join(runDir, 'raw', 'runner.json'), 'utf8'));
  delete runner.preflight_id;
  writeFileSync(join(runDir, 'raw', 'runner.json'), JSON.stringify(runner));
  const { errors } = rebuildRunRecord(join(runDir, 'raw'));
  assert.ok(errors.some((e) => e.includes('preflight_id')), errors.join('; '));
  const cli = spawnSync(process.execPath, [...NODE_FLAGS, CLI, 'collect', 'rebuild', join(runDir, 'raw')], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
  assert.match(cli.stdout + cli.stderr, /preflight_id/);
  assert.throws(() => readFileSync(join(runDir, 'run.json')));
});

test('collect rebuild gives a byte-identical run.json from the recorded raw folder (MET-NFR-02)', (t) => {
  const runDir = copyFixture(t);
  const first = spawnSync(process.execPath, [...NODE_FLAGS, CLI, 'collect', 'rebuild', join(runDir, 'raw')], { encoding: 'utf8' });
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const bytes = readFileSync(join(runDir, 'run.json'));
  assert.deepEqual(bytes, readFileSync(join(FIXTURE, 'run.json')));
  rmSync(join(runDir, 'run.json'));
  spawnSync(process.execPath, [...NODE_FLAGS, CLI, 'collect', 'rebuild', join(runDir, 'raw')]);
  assert.deepEqual(readFileSync(join(runDir, 'run.json')), bytes);
});

test('collectors run only after the agent process has exited (MET-NFR-01)', async (t) => {
  const runDir = copyFixture(t);
  const config = join(runDir, 'collect.json');
  writeFileSync(config, JSON.stringify({ schema_version: 1, programme_repo: PACKAGE, primary_service: 'llama-main' }));
  // A live process group stands in for the agent.
  const agent = spawn('sleep', ['30'], { detached: true });
  t.after(() => process.kill(-(agent.pid as number), 'SIGKILL'));
  const runner = JSON.parse(readFileSync(join(runDir, 'raw', 'runner.json'), 'utf8'));
  writeFileSync(join(runDir, 'raw', 'runner.json'), JSON.stringify({ ...runner, agent: { pgid: agent.pid } }));
  await assert.rejects(() => captureRun(runDir, config), CollectRefused);
  writeFileSync(join(runDir, 'raw', 'runner.json'), JSON.stringify({ ...runner, in_progress: true }));
  await assert.rejects(() => captureRun(runDir, config), CollectRefused);
});

test('capture reads the ledger, the OpenCode DB, versions and serving pins after exit, then writes run.json', async (t) => {
  const runDir = copyFixture(t);
  const raw = join(runDir, 'raw');
  for (const f of ['capture.json', 'opencode.db']) rmSync(join(raw, f));
  // The inference repository: a git repo whose ledger prints the fixture's rows.
  const inference = join(dirname(runDir), 'inference');
  mkdirSync(inference);
  const rows = JSON.parse(readFileSync(join(FIXTURE, 'raw', 'capture.json'), 'utf8')).ledger.rows;
  writeFileSync(join(inference, 'ledger'), `#!/bin/sh\ncat <<'X'\n${rows.map((r: unknown) => JSON.stringify(r)).join('\n')}\nX\n`);
  chmodSync(join(inference, 'ledger'), 0o755);
  const git = (...a: string[]) => spawnSync('git', ['-C', inference, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).stdout.trim();
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'ledger');
  // The run's private home holds the agent's OpenCode database.
  mkdirSync(join(runDir, 'home', 'data'), { recursive: true });
  makeOpenCodeDb(join(runDir, 'home', 'data', 'opencode.db'));
  const serving = { model_sha256: 'a'.repeat(64), runtime_build: 'b1', serving_profile_hash: 'c'.repeat(64) };
  const config = join(runDir, 'collect.json');
  writeFileSync(config, JSON.stringify({
    schema_version: 1,
    programme_repo: dirname(PACKAGE),
    primary_service: 'llama-main',
    opencode: { database: 'data/opencode.db', version_command: ['echo', 'opencode v2.4.5'] }, // what OpenCode 2.4.5 prints
    serving: { command: ['echo', JSON.stringify(serving)] },
    tokenizer: { command: ['wc', '-w'] },
  }));

  const result = await captureRun(runDir, config, { TOKEN_LEDGER: join(inference, 'ledger') });
  assert.deepEqual(result.errors, []);
  const record = JSON.parse(readFileSync(join(runDir, 'run.json'), 'utf8'));
  assert.equal(record.pins.commits.inference, git('rev-parse', 'HEAD'));
  assert.equal(record.pins.opencode_version, '2.4.5');
  assert.equal(record.pins.model_sha256, serving.model_sha256);
  assert.match(record.pins.agentkit_version, /^0\.0\.0\+[0-9a-f]{12}$/);
  assert.equal(record.measurements.M06.value, 450);
  assert.equal(record.measurements.M12.value, 11); // 4 + 4 + 3 words of synthetic tool output
  assert.equal(record.measurements.M27.unavailable_reason, "E0's depth-bucketed prefill and decode rates are not in capture.json");
  // The row before the run is not captured.
  assert.equal(JSON.parse(readFileSync(join(raw, 'capture.json'), 'utf8')).ledger.rows.length, 4);
  // capture.json and opencode.db are in the run's evidence manifest.
  const manifest = JSON.parse(readFileSync(join(runDir, 'manifest.json'), 'utf8')).files.map((f: { path: string }) => f.path);
  assert.ok(manifest.includes('raw/capture.json') && manifest.includes('raw/opencode.db'));
});

test('without a ledger, the ledger metrics are null with the reason, and nothing is estimated', async (t) => {
  const runDir = copyFixture(t);
  const config = join(runDir, 'collect.json');
  writeFileSync(config, JSON.stringify({ schema_version: 1, programme_repo: dirname(PACKAGE), primary_service: 'llama-main' }));
  const result = await captureRun(runDir, config, {});
  const m = result.record.measurements as Record<string, { value: unknown; unavailable_reason?: string }>;
  for (const id of ['M06', 'M08', 'M10', 'M16', 'M26']) {
    assert.equal(m[id]?.value, null, id);
    assert.match(m[id]?.unavailable_reason ?? '', /no ledger configured/);
  }
  assert.ok(result.errors.some((e) => e.includes('model_sha256')), 'serving pins are missing too');
});

test('M07 is the tokenised reasoning text when the provider reports reasoning 0 inside output (C-17)', (t) => {
  const raw = join(copyFixture(t), 'raw');
  makeOpenCodeDb(join(raw, 'opencode.db'), LOCAL_REASONING);
  const capture = JSON.parse(readFileSync(join(raw, 'capture.json'), 'utf8'));
  writeFileSync(join(raw, 'capture.json'), JSON.stringify({ ...capture, reasoning_tokens: { value: 21, source: 'tokenizer t over each reasoning part in the OpenCode DB' } }));
  const { record, errors } = rebuildRunRecord(raw);
  assert.deepEqual(errors, []);
  const m07 = (record.measurements as Record<string, { value: unknown; source: string }>).M07;
  assert.equal(m07?.value, 21);
  assert.match(m07?.source ?? '', /reasoning part/);
  assert.match(m07?.source ?? '', /inside M06/);
  assert.deepEqual(validateDocument('run-record', record), []);
});

test('M07 stays the DB field when the provider fills tokens.reasoning, even with a reasoning count captured', (t) => {
  const raw = join(copyFixture(t), 'raw');
  const capture = JSON.parse(readFileSync(join(raw, 'capture.json'), 'utf8'));
  writeFileSync(join(raw, 'capture.json'), JSON.stringify({ ...capture, reasoning_tokens: { value: 21, source: 'tokenizer t' } }));
  const { record } = rebuildRunRecord(raw);
  assert.equal(value(record, 'M07'), 13); // the STANDARD fixture's DB reasoning 5 + 8
});

test('capture counts the reasoning parts with the tokenizer, like the tool outputs', async (t) => {
  const runDir = copyFixture(t);
  const raw = join(runDir, 'raw');
  rmSync(join(raw, 'opencode.db'));
  mkdirSync(join(runDir, 'home', 'data'), { recursive: true });
  makeOpenCodeDb(join(runDir, 'home', 'data', 'opencode.db'), LOCAL_REASONING);
  const config = join(runDir, 'collect.json');
  writeFileSync(config, JSON.stringify({
    schema_version: 1,
    programme_repo: dirname(PACKAGE),
    primary_service: 'llama-main',
    opencode: { database: 'data/opencode.db' },
    tokenizer: { command: ['wc', '-w'] },
  }));
  await captureRun(runDir, config, {});
  const capture = JSON.parse(readFileSync(join(raw, 'capture.json'), 'utf8'));
  assert.equal(capture.reasoning_tokens.value, 7); // 4 + 3 words of synthetic reasoning
  assert.match(capture.reasoning_tokens.source, /reasoning part/);
});

test('the sampling values read from the server keep their limitation in the run record (MET-PRO-07)', (t) => {
  const raw = join(copyFixture(t), 'raw');
  const capture = JSON.parse(readFileSync(join(raw, 'capture.json'), 'utf8'));
  const sent = { values: { temperature: 0.6, seed: 1234 }, source: 'llama-server /slots', limitation: 'the last request of the run only' };
  writeFileSync(join(raw, 'capture.json'), JSON.stringify({ ...capture, sampling_sent: sent }));
  const { record, errors } = rebuildRunRecord(raw);
  assert.deepEqual(errors, []);
  assert.deepEqual((record.pins as { sampling?: unknown }).sampling, sent);
  assert.deepEqual(validateDocument('run-record', record), []);
});
