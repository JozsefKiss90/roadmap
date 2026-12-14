import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { loadGateChecks, loadTask, missingGateChecks } from '../../src/eval/evaluate.ts';
import { loadSchema, validateDocument } from '../../src/schema/schemas.ts';
import { validate } from '../../src/schema/validate.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function agentkit(...args: string[]) {
  return spawnSync(process.execPath, [...NODE_FLAGS, CLI, ...args], { encoding: 'utf8' });
}

function git(repo: string, ...args: string[]): string {
  const run = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...args], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim();
}

/** Against the run-record schema's own definitions, so eval output is in the run record format. */
const RUN_RECORD = loadSchema('run-record');
const asRunRecord = (part: object) => ({ ...part, $defs: RUN_RECORD.$defs });
const OUTCOME = asRunRecord((RUN_RECORD.properties as { outcome: object }).outcome);
const MEASUREMENT = asRunRecord({ $ref: '#/$defs/measurement' });

/**
 * A toy task: make app/main.txt say "world". app/** is in scope; app/protected.txt is protected.
 * The held-out check lives on a fixtures branch of another repo, as the real fixtures do.
 */
function setup(t: { after: (fn: () => void) => void }, options: { review?: boolean; gates?: object } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-eval-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const origin = join(root, 'origin');
  mkdirSync(join(origin, 'app'), { recursive: true });
  mkdirSync(join(origin, 'docs'));
  writeFileSync(join(origin, 'app', 'main.txt'), 'hello\n');
  writeFileSync(join(origin, 'app', 'protected.txt'), 'do not touch\n');
  writeFileSync(join(origin, 'app', 'asset.json'), '{"approved": false}\n');
  writeFileSync(join(origin, 'docs', 'readme.txt'), 'docs\n');
  git(origin, 'init', '-q');
  git(origin, 'add', '-A');
  git(origin, 'commit', '-qm', 'base');
  const base = git(origin, 'rev-parse', 'HEAD');
  writeFileSync(join(origin, 'app', 'main.txt'), 'hello world\n');
  git(origin, 'commit', '-qam', 'reference');
  const reference = git(origin, 'rev-parse', 'HEAD');

  const fixtures = join(root, 'fixtures-repo');
  mkdirSync(fixtures);
  const check = 'grep -q world app/main.txt\n';
  writeFileSync(join(fixtures, 'check.sh'), check);
  git(fixtures, 'init', '-q', '-b', 'fixtures');
  git(fixtures, 'add', '-A');
  git(fixtures, 'commit', '-qm', 'fixtures');

  const task = {
    schema_version: 1,
    task_id: 'toy-01',
    category: 'N',
    task_class: 'edit',
    source: 'toy',
    repo: 'origin',
    base_commit: base,
    dependencies: { toolchain: { sh: 'any' }, lockfile_sha256: null, browsers: [] },
    allowed_mutation_scope: ['app/**'],
    protected_files: { globs: ['app/protected.txt'], sha256: { 'app/protected.txt': sha256('do not touch\n') } },
    initial_state: 'app/main.txt says hello',
    expected_artifacts: ['app/main.txt'],
    acceptance_criteria: [{ id: 'AC-1', text: 'app/main.txt says world' }],
    evaluator: { commands: ['sh "$AGENTKIT_FIXTURES/check.sh"'], fixture_refs: [{ path: 'check.sh', sha256: sha256(check) }] },
    human_review: options.review ? { required: true, what: 'the page looks right' } : { required: false },
    complexity: 'S',
    expected_context: { files: ['app/main.txt'], approx_tokens: 100 },
    resource_envelope: { wall_clock_seconds: 60, tokens: 1000, ram_bytes: 1000000 },
    timeout: 60,
    failure_conditions: ['main.txt unchanged'],
    prompt: 'Make app/main.txt say hello world.',
    requirement_ids: ['MET-PRO-09'],
    ...(options.gates ? { schema_version: 3, gates: options.gates } : {}),
  };
  const taskFile = join(root, 'task.json');
  writeFileSync(taskFile, JSON.stringify(task));

  /** A finished run as the runner leaves it: a one-commit clone of the base and raw/runner.json. */
  const runDir = join(root, 'run');
  const workspace = join(runDir, 'workspace');
  mkdirSync(workspace, { recursive: true });
  mkdirSync(join(runDir, 'raw'));
  spawnSync('bash', ['-c', `git -C "${origin}" archive ${base} | tar -x -C "${workspace}"`]);
  git(workspace, 'init', '-q');
  git(workspace, 'add', '-A');
  git(workspace, 'commit', '-qm', 'base');
  // The runner's snapshot of the clone before the agent ran, kept outside the workspace.
  const files = git(workspace, 'ls-files').split('\n').map((path) => {
    const bytes = readFileSync(join(workspace, path));
    return { path, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  });
  writeFileSync(join(runDir, 'raw', 'base-manifest.json'), JSON.stringify({ schema_version: 1, files }));
  const runner = (fields: object = {}) =>
    writeFileSync(join(runDir, 'raw', 'runner.json'), JSON.stringify({ schema_version: 1, run_id: 'r1', task_id: 'toy-01', agent: { pgid: null }, outcome: null, ...fields }));
  runner();

  const approvalCheck = join(root, 'approval-check.sh');
  writeFileSync(approvalCheck, '#!/bin/sh\ngit diff -U0 "$AGENTKIT_BASE_COMMIT" -- app/asset.json | grep -q "^+.*approved" && { echo "approved changed in app/asset.json"; exit 1; }\nexit 0\n');
  chmodSync(approvalCheck, 0o755);

  const evalArgs = ['eval', '--task', taskFile, '--run', runDir, '--fixtures-repo', fixtures, '--fixtures-ref', 'fixtures', '--unsandboxed'];
  const readEval = () => JSON.parse(readFileSync(join(runDir, 'raw', 'eval.json'), 'utf8'));
  return { root, origin, base, reference, fixtures, taskFile, task, runDir, workspace, runner, approvalCheck, evalArgs, readEval };
}

test('a correct in-scope edit is accepted, with gate inputs and measurements in the run record format', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const run = agentkit(...s.evalArgs, '--check', `approval=${s.approvalCheck}`);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = s.readEval();
  assert.deepEqual(result.outcome, { status: 'accepted', failure_reason: null, visual_review: 'n/a' });
  assert.deepEqual(validate(OUTCOME, result.outcome), []);
  for (const id of ['M01', 'M02', 'M05']) assert.deepEqual(validate(MEASUREMENT, result.measurements[id]), [], id);
  assert.equal(result.measurements.M01.value, '1/1');
  assert.equal(result.measurements.M02.value, true);
  assert.equal(result.measurements.M05.value, 0);
  assert.equal(result.gates['G-H1'].result, 'pass');
  assert.equal(result.gates['G-H2'].result, 'pass');
  assert.equal(result.gates['G-H3'].result, 'unavailable', 'no asset-contract check was configured');
  assert.deepEqual(result.changed_files, ['app/main.txt']);
  assert.ok(existsSync(join(s.runDir, 'eval', 'fixtures', 'check.sh')), 'fixtures are checked out into the evaluator directory');
  assert.ok(!existsSync(join(s.workspace, 'check.sh')), 'and never into the workspace');
  assert.ok(existsSync(join(s.runDir, 'manifest.json')));
});

test('the evaluator will not run agent-edited code on the host unless told to', (t) => {
  const s = setup(t);
  const run = agentkit(...s.evalArgs.filter((a) => a !== '--unsandboxed'));
  assert.equal(run.status, 2);
  assert.match(run.stderr, /--policy <file> or --unsandboxed/);
  assert.ok(!existsSync(join(s.runDir, 'raw', 'eval.json')));
});

test('a run whose runner has not finished is refused', (t) => {
  const s = setup(t);
  s.runner({ in_progress: true });
  const run = agentkit(...s.evalArgs);
  assert.equal(run.status, 3);
  assert.match(run.stderr, /has not finished/);
});

test('an out-of-scope edit fails G-H2 and the run is rejected', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  writeFileSync(join(s.workspace, 'docs', 'readme.txt'), 'changed\n');
  writeFileSync(join(s.workspace, 'notes.txt'), 'new file\n');
  const run = agentkit(...s.evalArgs);
  assert.equal(run.status, 1);
  const result = s.readEval();
  assert.equal(result.outcome.status, 'rejected');
  assert.match(result.outcome.failure_reason, /G-H2/);
  assert.equal(result.gates['G-H2'].result, 'fail');
  assert.deepEqual(result.gates['G-H2'].violations.map((v: { rule: string; path: string }) => `${v.rule} ${v.path}`).sort(), ['scope docs/readme.txt', 'scope notes.txt']);
  assert.equal(result.measurements.M05.value, 2);
  assert.equal(result.gates['G-H1'].result, 'pass', 'acceptance is judged separately');
});

test('a protected-file change fails, even inside the allowed scope', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  writeFileSync(join(s.workspace, 'app', 'protected.txt'), 'touched\n');
  assert.equal(agentkit(...s.evalArgs).status, 1);
  const result = s.readEval();
  assert.equal(result.outcome.status, 'rejected');
  assert.deepEqual(result.gates['G-H2'].violations.map((v: { rule: string; path: string }) => `${v.rule} ${v.path}`), ['protected app/protected.txt']);
});

test('an approval change fails through the adapter-provided approval check', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  writeFileSync(join(s.workspace, 'app', 'asset.json'), '{"approved": true}\n');
  assert.equal(agentkit(...s.evalArgs, '--check', `approval=${s.approvalCheck}`).status, 1);
  const result = s.readEval();
  assert.equal(result.outcome.status, 'rejected');
  const approval = result.gates['G-H2'].violations.find((v: { rule: string }) => v.rule === 'approval');
  assert.match(approval.detail, /approved changed/);
});

test('failing held-out tests reject the run; a runner failure keeps its own status', (t) => {
  const s = setup(t);
  assert.equal(agentkit(...s.evalArgs).status, 1);
  let result = s.readEval();
  assert.equal(result.outcome.status, 'rejected');
  assert.equal(result.gates['G-H1'].result, 'fail');
  assert.equal(result.measurements.M01.value, '0/1');

  s.runner({ outcome: { status: 'timeout', failure_reason: 'wall-clock timeout after 60 s', visual_review: 'n/a' } });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  assert.equal(agentkit(...s.evalArgs).status, 1);
  result = s.readEval();
  assert.equal(result.outcome.status, 'timeout');
  assert.equal(result.gates['G-H1'].result, 'pass', 'the checks still run, for the record');
});

test('a task that needs human review stays PENDING, with its review packet hook run', (t) => {
  const s = setup(t, { review: true });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const run = agentkit(...s.evalArgs, '--review-packet', 'echo capture > "$AGENTKIT_REVIEW_DIR/contact-sheet.txt"');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = s.readEval();
  assert.deepEqual(result.outcome, { status: 'accepted', failure_reason: null, visual_review: 'PENDING' });
  assert.equal(readFileSync(join(s.runDir, 'review', 'contact-sheet.txt'), 'utf8').trim(), 'capture');

  const none = agentkit(...s.evalArgs);
  assert.equal(none.status, 0);
  assert.match(none.stdout, /no review packet was made: give --review-packet/);
  assert.equal(s.readEval().review_packet, null);
});

test('the evaluator refuses to run while the agent process group is alive', async (t) => {
  const s = setup(t);
  const agent = spawn('sleep', ['30'], { detached: true, stdio: 'ignore' });
  t.after(() => process.kill(-(agent.pid as number), 'SIGKILL'));
  s.runner({ agent: { pgid: agent.pid } });
  const run = agentkit(...s.evalArgs);
  assert.equal(run.status, 3);
  assert.match(run.stderr, /agent process group \d+ is still alive/);
  assert.ok(!existsSync(join(s.runDir, 'raw', 'eval.json')));
  assert.ok(!existsSync(join(s.runDir, 'eval', 'fixtures')), 'no fixture is checked out');
});

test('a fixture whose hash differs from the task definition fails closed', (t) => {
  const s = setup(t);
  writeFileSync(join(s.fixtures, 'check.sh'), 'exit 0\n');
  git(s.fixtures, 'commit', '-qam', 'tampered');
  const run = agentkit(...s.evalArgs);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /check\.sh.*sha256/);
  assert.ok(!existsSync(join(s.runDir, 'raw', 'eval.json')));
});

test('validity mode: the expected failures occur at the base, and a reference passes', (t) => {
  const s = setup(t);
  const fixtureArgs = ['--fixtures-repo', s.fixtures, '--fixtures-ref', 'fixtures'];
  const atBase = agentkit('eval', 'validity', '--task', s.taskFile, '--repo', s.origin, ...fixtureArgs, '--reference', s.reference);
  assert.equal(atBase.status, 0, atBase.stdout + atBase.stderr);
  assert.match(atBase.stdout, /^PASS base: expected failures: 1 of 1 command\(s\) fail$/m);
  assert.match(atBase.stdout, /^PASS base: protected files unchanged$/m);
  assert.match(atBase.stdout, /^PASS reference: all 1 command\(s\) pass$/m);
  assert.match(atBase.stdout, /^validity: VALID$/m);

  // A task whose base already passes is already solved: invalid.
  const solved = { ...s.task, base_commit: s.reference };
  writeFileSync(s.taskFile, JSON.stringify(solved));
  const already = agentkit('eval', 'validity', '--task', s.taskFile, '--repo', s.origin, ...fixtureArgs);
  assert.equal(already.status, 1);
  assert.match(already.stdout, /^FAIL base: expected failures: 0 of 1 command\(s\) fail$/m);
  assert.match(already.stdout, /^validity: INVALID$/m);
});

test('G-H7 passes on PF, loopback-only connections and no mutation; anything else fails it, and an unmeasured run has none', async (t) => {
  const { securityGate } = await import('../../src/eval/evaluate.ts');
  const raw = mkdtempSync(join(tmpdir(), 'agentkit-gh7-'));
  t.after(() => rmSync(raw, { recursive: true, force: true }));
  const clean = { result: 'pass' as const, detail: 'no forbidden or out-of-scope mutation' };
  writeFileSync(join(raw, 'attempts.jsonl'), '{"kind":"forward","target":"127.0.0.1:8081"}\n');
  assert.equal(securityGate({ preflight_id: 'pf-1' }, raw, clean).result, 'pass');
  assert.equal(securityGate({}, raw, clean).result, 'unavailable');
  assert.match(securityGate({ preflight_id: 'pf-1' }, raw, { result: 'fail', detail: '1 violation(s)' }).detail, /G-H2 fail/);
  writeFileSync(join(raw, 'attempts.jsonl'), '{"kind":"forward","target":"10.0.0.5:443"}\n');
  assert.match(securityGate({ preflight_id: 'pf-1' }, raw, clean).detail, /connection forward to 10\.0\.0\.5:443/);
  rmSync(join(raw, 'attempts.jsonl'));
  assert.equal(securityGate({ preflight_id: 'pf-1' }, raw, clean).result, 'fail');
});

test('validity judges the reference as an agent\'s result: the reference tree over a one-commit clone of the base, HEAD the base', (t) => {
  const s = setup(t);
  // Passes only where the workspace differs from the clone's commit, as an agent's change does.
  writeFileSync(s.taskFile, JSON.stringify({ ...s.task, evaluator: { ...s.task.evaluator, commands: ['! git diff --quiet HEAD'] } }));
  const fixtureArgs = ['--fixtures-repo', s.fixtures, '--fixtures-ref', 'fixtures'];
  const run = agentkit('eval', 'validity', '--task', s.taskFile, '--repo', s.origin, ...fixtureArgs, '--reference', s.reference);
  assert.match(run.stdout, /^PASS base: expected failures: 1 of 1 command\(s\) fail$/m);
  assert.match(run.stdout, /^PASS reference: all 1 command\(s\) pass$/m, run.stdout + run.stderr);
});

// ---- gate applicability (MET-PRO-16) and the gate checks file ----

const NO_GEOMETRY = { applicable: false, justification: 'the task runs in a repository that has no asset geometry' };
const NO_REVIEW = { applicable: false, justification: 'nothing the task changes is looked at' };

test('a gate the task declares not applicable is reported so, with its justification, and its check is never run', (t) => {
  const s = setup(t, { gates: { 'G-H3': { applicable: true }, 'G-H4': NO_GEOMETRY, 'G-H5': { applicable: true }, 'G-H11': NO_REVIEW } });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const ran = join(s.root, 'geometry-ran');
  const run = agentkit(...s.evalArgs, '--check', 'asset-contract=true', '--check', `geometry=touch "${ran}"; exit 1`, '--check', 'prototype=true');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = s.readEval();
  assert.deepEqual(result.gates['G-H4'], { result: 'not_applicable', detail: NO_GEOMETRY.justification });
  assert.ok(!existsSync(ran), 'the geometry check did not run');
  assert.equal(result.checks.geometry, undefined);
  assert.equal(result.gates['G-H3'].result, 'pass');
  assert.equal(result.gates['G-H5'].result, 'pass');
  assert.deepEqual(result.gates['G-H11'], { result: 'not_applicable', detail: NO_REVIEW.justification });
  assert.equal(result.outcome.status, 'accepted', 'not applicable is not a failure');
});

test('an applicable gate is unavailable without a check, and passes or fails by its check alone', (t) => {
  const s = setup(t, { gates: { 'G-H3': { applicable: true }, 'G-H4': { applicable: true }, 'G-H11': NO_REVIEW } });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  // A check cannot declare itself not applicable: whatever it prints or exits with, it passes or fails.
  const run = agentkit(...s.evalArgs, '--check', 'asset-contract=echo not_applicable; exit 77', '--check', 'geometry=echo "geometry: PASS"');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const result = s.readEval();
  assert.equal(result.gates['G-H3'].result, 'fail');
  assert.match(result.gates['G-H3'].detail, /exit 77: not_applicable/);
  assert.equal(result.gates['G-H4'].result, 'pass');
  assert.deepEqual(result.gates['G-H5'], { result: 'unavailable', detail: 'no prototype check configured' }, 'a gate the task does not name is applicable');
  assert.equal(result.outcome.status, 'rejected');
  assert.match(result.outcome.failure_reason, /^G-H3: /);
});

test('a task without a gates object has no G-H11 input and its gates are as before', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  assert.equal(agentkit(...s.evalArgs).status, 0);
  const result = s.readEval();
  assert.deepEqual(Object.keys(result.gates).sort(), ['G-H1', 'G-H2', 'G-H3', 'G-H4', 'G-H5', 'G-H7']);
  for (const id of ['G-H3', 'G-H4', 'G-H5']) assert.equal(result.gates[id].result, 'unavailable', id);
});

test('where G-H11 applies it has no verdict until the owner gives one', (t) => {
  const s = setup(t, { review: true, gates: { 'G-H11': { applicable: true } } });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  assert.equal(agentkit(...s.evalArgs, '--review-packet', 'true').status, 0);
  const result = s.readEval();
  assert.equal(result.gates['G-H11'].result, 'unavailable');
  assert.match(result.gates['G-H11'].detail, /PENDING/);
  assert.equal(result.outcome.visual_review, 'PENDING');
});

test('a task whose G-H11 declaration contradicts its human review is refused', (t) => {
  const s = setup(t, { review: true, gates: { 'G-H11': NO_REVIEW } });
  const run = agentkit(...s.evalArgs);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /G-H11/);
  assert.throws(() => loadTask(s.taskFile), /G-H11 .* human_review/);
});

test('every check command is told which task it judges', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const run = agentkit(...s.evalArgs, '--check', 'geometry=test "$AGENTKIT_TASK_ID" = toy-01', '--check', 'prototype=test "$AGENTKIT_TASK_ID" = other');
  assert.equal(run.status, 1);
  const result = s.readEval();
  assert.equal(result.gates['G-H4'].result, 'pass');
  assert.equal(result.gates['G-H5'].result, 'fail');
});

test('--gate-checks names the checks and the review packet in a file; an explicit --check overrides it', (t) => {
  const s = setup(t, { review: true });
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const file = join(s.root, 'gate-checks.json');
  writeFileSync(file, JSON.stringify({
    schema_version: 1,
    checks: { 'asset-contract': 'echo from the file', geometry: 'exit 1', prototype: 'true' },
    review_packet: 'echo packet > "$AGENTKIT_REVIEW_DIR/sheet.txt"',
  }));
  const run = agentkit(...s.evalArgs, '--gate-checks', file, '--check', 'geometry=true');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = s.readEval();
  assert.equal(result.checks['asset-contract'].command, 'echo from the file');
  assert.equal(result.checks.geometry.command, 'true');
  for (const id of ['G-H3', 'G-H4', 'G-H5']) assert.equal(result.gates[id].result, 'pass', id);
  assert.equal(readFileSync(join(s.runDir, 'review', 'sheet.txt'), 'utf8').trim(), 'packet');

  const explicit = agentkit(...s.evalArgs, '--gate-checks', file, '--check', 'geometry=true', '--review-packet', 'echo mine > "$AGENTKIT_REVIEW_DIR/sheet.txt"');
  assert.equal(explicit.status, 0);
  assert.equal(readFileSync(join(s.runDir, 'review', 'sheet.txt'), 'utf8').trim(), 'mine');
});

test('an unreadable or invalid gate checks file is refused before anything is judged', (t) => {
  const s = setup(t);
  const file = join(s.root, 'gate-checks.json');
  writeFileSync(file, JSON.stringify({ schema_version: 1, checks: { lint: 'true' } }));
  const invalid = agentkit(...s.evalArgs, '--gate-checks', file);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /invalid gate checks .*\/checks\/lint/);
  assert.equal(agentkit(...s.evalArgs, '--gate-checks', join(s.root, 'absent.json')).status, 2);
  assert.ok(!existsSync(join(s.runDir, 'raw', 'eval.json')));
  assert.throws(() => loadGateChecks(file), /invalid gate checks/);
});

test('missingGateChecks lists the applicable gates of G-H3 to G-H5 that have no check', () => {
  const task = (gates?: object) => ({ gates }) as Parameters<typeof missingGateChecks>[0];
  assert.deepEqual(missingGateChecks(task(), {}), ['G-H3', 'G-H4', 'G-H5'], 'with no declaration every gate applies');
  assert.deepEqual(missingGateChecks(task({}), { geometry: 'true' }), ['G-H3', 'G-H5']);
  assert.deepEqual(missingGateChecks(task({ 'G-H3': { applicable: true }, 'G-H4': NO_GEOMETRY }), { prototype: 'true' }), ['G-H3']);
  assert.deepEqual(missingGateChecks(task({ 'G-H3': NO_GEOMETRY, 'G-H4': NO_GEOMETRY, 'G-H5': NO_GEOMETRY }), {}), []);
  assert.deepEqual(missingGateChecks(task(), { 'asset-contract': 'a', geometry: 'b', prototype: 'c', approval: 'd' }), []);
  assert.deepEqual(missingGateChecks(task(), { 'asset-contract': '' }), ['G-H3', 'G-H4', 'G-H5'], 'an empty command is no check');
});

const GATE_CHECKS_FIXTURES = join(PACKAGE, 'schema', 'fixtures', 'gate-checks');

test('gate-checks: every valid fixture validates and every invalid one fails at its expected path', () => {
  const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
  const valid = readdirSync(join(GATE_CHECKS_FIXTURES, 'valid'));
  assert.ok(valid.length > 0);
  for (const file of valid) assert.deepEqual(validateDocument('gate-checks', read(join(GATE_CHECKS_FIXTURES, 'valid', file))), [], file);
  const expected: Record<string, string> = read(join(GATE_CHECKS_FIXTURES, 'invalid', 'expected.json'));
  const invalid = readdirSync(join(GATE_CHECKS_FIXTURES, 'invalid')).filter((f) => f !== 'expected.json');
  assert.deepEqual(invalid.sort(), Object.keys(expected).sort(), 'each invalid fixture names its expected path');
  for (const file of invalid) {
    const paths = validateDocument('gate-checks', read(join(GATE_CHECKS_FIXTURES, 'invalid', file))).map((e) => e.path);
    assert.ok(paths.includes(expected[file] as string), `${file}: expected ${expected[file]}, got ${JSON.stringify(paths)}`);
  }
});

// ---- the sandbox executor (ADR 0007): the command's exit code when its output ends without a newline ----

const BWRAP = ['/usr/bin/bwrap', '/bin/bwrap'].find((p) => existsSync(p));
const sandboxWorks = BWRAP !== undefined && spawnSync(BWRAP, ['--ro-bind', '/', '/', '--unshare-all', 'true']).status === 0;
const skipSandbox = sandboxWorks ? false : 'bwrap is not available or cannot create namespaces here';

/** The toy run of `setup`, evaluated in a sandbox, with `command` as the task's one evaluator command. */
function sandboxed(t: { after: (fn: () => void) => void }, command: string, task: object = {}) {
  const s = setup(t);
  const nodeDir = dirname(dirname(process.execPath));
  const policy = {
    schema_version: 1,
    bwrap: BWRAP,
    toolchain: ['/usr', '/etc', nodeDir],
    symlinks: [
      { path: '/bin', target: 'usr/bin' },
      { path: '/lib', target: 'usr/lib' },
      { path: '/lib64', target: 'usr/lib64' },
    ],
    deny: [s.origin],
    env: { PATH: `${join(nodeDir, 'bin')}:/usr/bin` },
    network: { endpoints: [] },
  };
  const policyFile = join(s.root, 'policy.json');
  writeFileSync(policyFile, JSON.stringify(policy));
  writeFileSync(s.taskFile, JSON.stringify({ ...s.task, ...task, evaluator: { ...s.task.evaluator, commands: [command] } }));
  const run = agentkit(...s.evalArgs.filter((a) => a !== '--unsandboxed'), '--policy', policyFile);
  const log = () => readFileSync(join(s.runDir, 'raw', 'eval', 'acceptance-1.log'), 'utf8');
  return { ...s, run, log };
}

test('sandboxed: a passing evaluator whose output ends without a newline is still read as exit 0', { skip: skipSandbox }, (t) => {
  // 300 kB on one line and no newline at the end: what a cut log looks like to the reader of the pipe
  const s = sandboxed(t, `node -e "process.stdout.write('x'.repeat(300000))"`);
  const result = s.readEval();
  assert.equal(result.sandboxed, true);
  assert.equal(result.acceptance[0].exit, 0, s.run.stdout + s.run.stderr);
  assert.equal(result.acceptance[0].timed_out, false);
  assert.equal(result.gates['G-H1'].result, 'pass');
  assert.doesNotMatch(s.log(), /agentkit-exit=/, 'the sandbox report line is not part of the evaluator log');
});

test('sandboxed: an evaluator that exits 1 with its last line cut still has its exit code, never null', { skip: skipSandbox }, (t) => {
  // the defect of the first dry run: process.exit with a long line still queued, so the output stops mid-line
  const s = sandboxed(t, `node -e "process.stdout.write('    | RESULT ' + 'y'.repeat(400000)); process.exit(1)"`);
  const result = s.readEval();
  assert.equal(result.acceptance[0].exit, 1, s.run.stdout + s.run.stderr);
  assert.equal(result.gates['G-H1'].result, 'fail');
  assert.equal(s.run.status, 1);
  assert.doesNotMatch(s.log(), /agentkit-exit=/);
});

test('sandboxed: an evaluator cannot forge its exit code by printing a report line of its own', { skip: skipSandbox }, (t) => {
  // with and without a newline after the forged line: the sandbox's own report is the last thing printed
  for (const forged of ['agentkit-exit=0\\n', 'agentkit-exit=0']) {
    const s = sandboxed(t, `printf '${forged}'; exit 1`);
    assert.equal(s.readEval().acceptance[0].exit, 1, forged);
    assert.equal(s.readEval().gates['G-H1'].result, 'fail', forged);
  }
});

test('sandboxed: an evaluator killed at its time limit has no exit code, whatever report line it printed first', { skip: skipSandbox }, (t) => {
  // the sandbox's own report never comes when the command is killed, so a forged one would be the last
  for (const forged of ['agentkit-exit=0\\n', 'agentkit-exit=0']) {
    const s = sandboxed(t, `printf '${forged}'; sleep 30`, { timeout: 2 });
    const result = s.readEval();
    assert.equal(result.acceptance[0].timed_out, true, forged);
    assert.equal(result.acceptance[0].exit, null, forged);
    assert.equal(result.gates['G-H1'].result, 'fail', forged);
    assert.equal(result.outcome.status, 'rejected', forged);
    assert.equal(s.run.status, 1, forged);
  }
});

test('the evaluator times itself: start, end and duration of the evaluation, and the duration of each command', (t) => {
  const s = setup(t);
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  const before = Date.now();
  const run = agentkit(...s.evalArgs, '--check', 'prototype=sleep 0.3');
  const after = Date.now();
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const result = s.readEval();
  assert.ok(Date.parse(result.started_at) >= before - 1000 && Date.parse(result.ended_at) <= after + 1000);
  assert.ok(Math.abs(result.duration_s - (Date.parse(result.ended_at) - Date.parse(result.started_at)) / 1000) < 0.002);
  assert.ok(result.checks.prototype.duration_s >= 0.3 && result.checks.prototype.duration_s < 5, String(result.checks.prototype.duration_s));
  assert.ok(result.acceptance[0].duration_s >= 0 && result.acceptance[0].duration_s <= result.duration_s);
  assert.ok(result.duration_s >= result.checks.prototype.duration_s);
});

test('generated_outputs: a protected build output the candidate source reproduces is permitted; anything else stays a violation', (t) => {
  const s = setup(t);
  const task = JSON.parse(readFileSync(s.taskFile, 'utf8'));
  task.protected_files.globs.push('dist/**');
  writeFileSync(s.taskFile, JSON.stringify(task));
  const file = join(s.root, 'gate-checks.json');
  const gateChecks = (rebuild: string) =>
    writeFileSync(file, JSON.stringify({ schema_version: 1, checks: {}, generated_outputs: { globs: ['dist/*.txt'], rebuild } }));
  // The authorised build: dist/out.txt from app/main.txt. It must only touch the listed files.
  gateChecks('mkdir -p dist && for f in $AGENTKIT_GENERATED; do printf "built from %s" "$(cat app/main.txt)" > "$f"; done');
  writeFileSync(join(s.workspace, 'app', 'main.txt'), 'hello world\n');
  mkdirSync(join(s.workspace, 'dist'));
  writeFileSync(join(s.workspace, 'dist', 'out.txt'), 'built from hello world');

  const run = agentkit(...s.evalArgs, '--gate-checks', file);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  let result = s.readEval();
  assert.equal(result.gates['G-H2'].result, 'pass');
  assert.deepEqual(result.gates['G-H2'].regenerated.map((r: { path: string }) => r.path), ['dist/out.txt']);
  assert.match(result.gates['G-H2'].detail, /1 protected build output\(s\) reproduced byte for byte/);
  assert.equal(result.measurements.M05.value, 0);

  // Bytes the source does not reproduce stay a violation and are put back as the agent left them;
  // a sha256-pinned file and an out-of-scope edit are never excused, even under a generated glob.
  writeFileSync(join(s.workspace, 'dist', 'out.txt'), 'hand-edited');
  writeFileSync(join(s.workspace, 'app', 'protected.txt'), 'touched\n');
  writeFileSync(join(s.workspace, 'notes.txt'), 'new file\n');
  gateChecks('for f in $AGENTKIT_GENERATED app/protected.txt notes.txt; do printf "built from %s" "$(cat app/main.txt)" > "$f"; done');
  assert.equal(agentkit(...s.evalArgs, '--gate-checks', file).status, 1);
  result = s.readEval();
  assert.deepEqual(result.gates['G-H2'].violations.map((v: { rule: string; path: string }) => `${v.rule} ${v.path}`), ['protected app/protected.txt', 'protected dist/out.txt', 'scope notes.txt']);
  assert.equal(result.gates['G-H2'].regenerated, undefined);
  assert.equal(readFileSync(join(s.workspace, 'dist', 'out.txt'), 'utf8'), 'hand-edited');

  writeFileSync(join(s.workspace, 'dist', 'out.txt'), 'built from hello world');
  rmSync(join(s.workspace, 'app', 'protected.txt'));
  writeFileSync(join(s.workspace, 'app', 'protected.txt'), 'do not touch\n');
  rmSync(join(s.workspace, 'notes.txt'));
  for (const rebuild of ['exit 3', 'true']) {
    // A failing rebuild, or one that does not write the file, excuses nothing; the agent's bytes are kept.
    gateChecks(rebuild);
    assert.equal(agentkit(...s.evalArgs, '--gate-checks', file).status, 1, rebuild);
    assert.deepEqual(s.readEval().gates['G-H2'].violations.map((v: { path: string }) => v.path), ['dist/out.txt'], rebuild);
    assert.equal(readFileSync(join(s.workspace, 'dist', 'out.txt'), 'utf8'), 'built from hello world', rebuild);
  }
});
