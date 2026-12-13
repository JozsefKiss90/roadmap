import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
  for (let i = 1; i <= 29; i++) {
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
  assert.equal(value(record, 'M13'), '2000/100/1/4.4 written; 2000/100/1/4.4 applied'); // summary input (300 + 1700 cached) / output / count / seconds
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
    generated: { ledger: 400, opencode: 393, difference: 0.0175, flagged: false, raw_difference: 0.0175, classified: 0, unexplained: 7 },
    input: { ledger: 4500, opencode: 4500, difference: 0, flagged: false, raw_difference: 0, classified: 0, unexplained: 0 },
    flagged: false,
    basis: 'unexplained_residual',
  });
  makeOpenCodeDb(join(runDir, 'raw', 'opencode.db'), {
    ...STANDARD,
    messages: STANDARD.messages.map((m) => (m.tokens ? { ...m, tokens: { ...m.tokens, output: m.tokens.output - 10 } } : m)),
  });
  const wider = rebuildRunRecord(join(runDir, 'raw')).record.reconciliation as { flagged: boolean; generated: { difference: number; raw_difference: number } };
  assert.equal(wider.flagged, true);
  assert.equal(wider.generated.raw_difference, 0.0925); // 363 against 400
  // Per request: 15 and 12 on the two answers; the summary row (100) and the compaction message (90) no longer match each other.
  assert.equal(wider.generated.difference, 0.5425);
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

/** Relay lines for the fixture's three primary requests (10:00:10, 10:01:00, 10:03:00), the third marked as a summary. */
function relayLines(): string {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 12, 10, 0, 0) + s * 1000).toISOString();
  const line = (seq: number, start: number, end: number, usage: [number, number], markers: string[] = []) => ({
    seq, connection: seq, target: '127.0.0.1:8080', method: 'POST', path: '/v1/chat/completions',
    started_at: at(start), request_sent_at: at(start), first_byte_at: at(start + 1), ended_at: at(end), ended: 'complete', status: 200, request_bytes: 10, response_bytes: 10,
    body: { sha256: String(seq).repeat(64).slice(0, 64), model: 'm', stream: true, messages: 2, tools: 3, system_sha256: 'a'.repeat(64), last_role: 'user', markers, declared: seq === 3 ? { temperature: 0.2 } : { temperature: 0.6, top_p: 0.95 } },
    response: { id: `c${seq}`, prompt_tokens: usage[0], completion_tokens: usage[1] },
  });
  return [line(1, 4, 10.2, [1000, 100]), line(2, 50, 60.2, [1500, 200]), line(3, 170, 180.2, [2000, 100], ['summary'])].map((l) => JSON.stringify(l)).join('\n') + '\n';
}

test('with the relay log in the raw folder, starts are observed and the sampling each request declared is listed by set (MET-PRO-13)', (t) => {
  const raw = join(copyFixture(t), 'raw');
  writeFileSync(join(raw, 'requests.jsonl'), relayLines());
  const { record, errors } = rebuildRunRecord(raw);
  assert.deepEqual(errors, []);
  const r = record as unknown as {
    accounting: { request_coverage: unknown; complete: boolean };
    sampling_evidence: { declared: { sets: unknown }; effective: { values: unknown }; inherited_defaults: { values: unknown; reason: string } };
    requests: { list: { started: { basis: string }; delivered: { basis: string } }[]; relay_counts: unknown };
  };
  assert.deepEqual(r.accounting.request_coverage, { started: 3, with_ledger_row: 3, value: 1, basis: 'observed' });
  assert.equal(r.accounting.complete, true);
  assert.ok(r.requests.list.every((e) => e.started.basis === 'observed' && e.delivered.basis === 'observed'));
  assert.deepEqual(r.requests.relay_counts, { summary_requested: 1, summary_delivered: 1, summary_cut_short: 0, resent: 0 });
  // Declared, effective and inherited are three headings: the declared sets say nothing about the other two.
  assert.deepEqual(r.sampling_evidence.declared.sets, [{ values: { temperature: 0.2 }, requests: 1 }, { values: { temperature: 0.6, top_p: 0.95 }, requests: 2 }]);
  assert.equal(r.sampling_evidence.inherited_defaults.values, null);
  assert.match(r.sampling_evidence.inherited_defaults.reason, /sampling_defaults/);
  // MET-NFR-02: the same raw folder gives the same bytes.
  assert.equal(JSON.stringify(rebuildRunRecord(raw).record), JSON.stringify(record));
});

test('M17 is reported by class, and M22 and the GPU reservation come from the timers in the raw folder', (t) => {
  const raw = join(copyFixture(t), 'raw');
  const before = rebuildRunRecord(raw).record as unknown as { tool_failures: unknown; time_decomposition: { outside_m04: { gpu_reservation_s: { value: number | null } } } };
  assert.deepEqual(before.tool_failures, { calls: 3, failed: 1, permission_rejected: 1, execution_error: 0, malformed_call: 0, timeout: 0, by_error_type: { 'permission.rejected': 1 } });
  assert.equal(before.time_decomposition.outside_m04.gpu_reservation_s.value, null);
  writeFileSync(join(raw, 'operator.jsonl'), '');
  assert.equal(value(rebuildRunRecord(raw).record, 'M22'), 0);
  writeFileSync(join(raw, 'operator.jsonl'), ['{"event":"start","at":"2026-12-12T10:01:00Z"}', '{"event":"stop","at":"2026-12-12T10:02:30Z","note":"private"}', '{"event":"start","at":"2026-12-12T10:04:00Z"}', '{"event":"stop","at":"2026-12-12T10:04:30Z"}'].join('\n') + '\n');
  const timed = rebuildRunRecord(raw).record;
  assert.equal(value(timed, 'M22'), 2);
  assert.doesNotMatch(JSON.stringify(timed), /private/, 'the note stays in the raw folder');
  writeFileSync(join(raw, 'operator.jsonl'), '{"event":"start","at":"2026-12-12T10:01:00Z"}\n');
  assert.equal(value(rebuildRunRecord(raw).record, 'M22'), null);
  writeFileSync(join(raw, 'gpu-lock.jsonl'), '{"event":"acquired","at":"2026-12-12T09:59:50Z"}\n{"event":"released","at":"2026-12-12T10:05:20Z","exit":0}\n');
  const locked = rebuildRunRecord(raw).record as unknown as { time_decomposition: { m04_s: number; outside_m04: { gpu_reservation_s: { value: number } } } };
  assert.equal(locked.time_decomposition.outside_m04.gpu_reservation_s.value, 330); // longer than M04 (300)
  assert.equal(locked.time_decomposition.m04_s, 300);
});

test('a command that matches a verification pattern is a candidate; M15 and M18 stay null (MET-RUN-12)', (t) => {
  const raw = join(copyFixture(t), 'raw');
  const runner = JSON.parse(readFileSync(join(raw, 'runner.json'), 'utf8'));
  writeFileSync(join(raw, 'runner.json'), JSON.stringify({ ...runner, verification_patterns: ['^npm (run )?test\\b', '\\btsc\\b'] }));
  const { record, errors } = rebuildRunRecord(raw);
  assert.deepEqual(errors, []);
  assert.deepEqual((record as unknown as { verification: unknown }).verification, { patterns: 2, candidates: 1 });
  for (const id of ['M15', 'M18']) {
    const m = (record.measurements as Record<string, { value: unknown; unavailable_reason?: string }>)[id];
    assert.equal(m?.value, null);
    assert.match(m?.unavailable_reason ?? '', /not established.*1 command\(s\) match a verification pattern/);
  }
});

test('the record carries the hashes of the configuration that ran; preserved bytes that no longer match are an error (MET-RUN-11)', (t) => {
  const raw = join(copyFixture(t), 'raw');
  const bytes = '{"schema_version":4}\n';
  mkdirSync(join(raw, 'config'));
  writeFileSync(join(raw, 'config', 'runner.json'), bytes);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const config = { run_id: 'exp1-t1-control-r1', files: { 'runner.json': hash }, resolved_sha256: 'b'.repeat(64), agent_resolved_config_sha256: null, executables: [{ role: 'health', name: 'health.sh', sha256: 'c'.repeat(64) }], measuring_code_sha256: 'd'.repeat(64), lockfiles: [], origins: { 'runner.json': '/somewhere/private/runner.json' } };
  const runner = JSON.parse(readFileSync(join(raw, 'runner.json'), 'utf8'));
  writeFileSync(join(raw, 'runner.json'), JSON.stringify({ ...runner, config }));
  const { record, errors } = rebuildRunRecord(raw);
  assert.deepEqual(errors, []);
  const provenance = (record as unknown as { provenance: { config: Record<string, unknown>; commits: { inference: { dirty: boolean | null } } } }).provenance;
  assert.equal((provenance.config.files as Record<string, string>)['runner.json'], hash);
  assert.equal(provenance.config.run_id, 'exp1-t1-control-r1');
  assert.doesNotMatch(JSON.stringify(record), /somewhere\/private/, 'where a file was read from stays in the raw folder');
  // The preserved copy is altered after the run: a rebuild says so and writes nothing.
  writeFileSync(join(raw, 'config', 'runner.json'), '{"schema_version":4,"min_free_ram_bytes":2}\n');
  assert.ok(rebuildRunRecord(raw).errors.some((e) => /raw\/config.*runner\.json/.test(e)));
});

test('a run made before the configuration was preserved says so: its hashes are null with the reason', (t) => {
  const { record } = rebuildRunRecord(join(copyFixture(t), 'raw'));
  const provenance = (record as unknown as { provenance: { config: null; config_unavailable_reason: string; commits: { inference: { dirty: boolean; reason: string } } } }).provenance;
  assert.equal(provenance.config, null);
  assert.match(provenance.config_unavailable_reason, /preserved no configuration bytes/);
  assert.equal(provenance.commits.inference.dirty, false); // the flag the ledger reading carried
  assert.match(provenance.commits.inference.reason, /flag only/);
});

test("the evaluator's own time is outside M04: taken from raw/eval.json, and null with the reason when the evaluator did not time itself", (t) => {
  type Timed = { time_decomposition: { outside_m04: { evaluator_s: { value: number | null; reason?: string } } } };
  const run = copyFixture(t);
  const before = (rebuildRunRecord(join(run, 'raw')).record as unknown as Timed).time_decomposition.outside_m04.evaluator_s;
  assert.equal(before.value, null);
  assert.match(before.reason ?? '', /before the evaluator was timed/);
  const evalFile = join(run, 'raw', 'eval.json');
  writeFileSync(evalFile, JSON.stringify({ ...JSON.parse(readFileSync(evalFile, 'utf8')), started_at: '2026-01-01T00:00:00.000Z', ended_at: '2026-01-01T00:00:41.250Z', duration_s: 41.25 }));
  const after = (rebuildRunRecord(join(run, 'raw')).record as unknown as Timed).time_decomposition.outside_m04.evaluator_s;
  assert.equal(after.value, 41.25);
});
