import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSchema } from '../../src/schema/schemas.ts';
import { validate } from '../../src/schema/validate.ts';
import { listFiles, sha256 } from '../../src/run/evidence.ts';
import { loadRunnerConfig } from '../../src/run/runner.ts';
import { policySha256 } from '../../src/preflight/admission.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const BWRAP = ['/usr/bin/bwrap', '/bin/bwrap'].find((p) => existsSync(p));
const sandboxWorks = BWRAP !== undefined && spawnSync(BWRAP, ['--ro-bind', '/', '/', '--unshare-all', 'true']).status === 0;
const skip = sandboxWorks ? false : 'bwrap is not available or cannot create namespaces here';
const RUN_RECORD = loadSchema('run-record');
const MEASUREMENT = { $ref: '#/$defs/measurement', $defs: RUN_RECORD.$defs };

/** Run the CLI asynchronously, so the stub endpoint in this process keeps answering. */
function agentkit(...args: string[]): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', CLI, ...args]);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (status) => done({ status, stdout, stderr }));
  });
}

function git(repo: string, ...args: string[]): string {
  return spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...args], { encoding: 'utf8' }).stdout.trim();
}

/** A stub OpenAI-compatible endpoint on loopback that answers every completion with "hello world"; a body with `hang` is never answered. */
async function stubModel(t: { after: (fn: () => void) => void }) {
  const requests: unknown[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      requests.push(JSON.parse(body || 'null'));
      if ((JSON.parse(body || 'null') as { hang?: boolean } | null)?.hang) return;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hello world' } }] }));
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  t.after(() => server.closeAllConnections());
  return { port: (server.address() as { port: number }).port, requests };
}

const AGENT = `import { readFileSync, writeFileSync } from 'node:fs';
const [promptFile, port] = process.argv.slice(2);
const prompt = readFileSync(promptFile, 'utf8');
const reply = await fetch('http://127.0.0.1:' + port + '/v1/chat/completions', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], temperature: 0 }),
}).then((r) => r.json());
writeFileSync('app/main.txt', reply.choices[0].message.content + '\\n');
console.log('agent done');
`;

interface SetupOptions {
  lockExit?: number;
  prompt?: string;
  timeout?: number;
  command?: string[];
  profileNote?: string;
  policy?: Record<string, unknown>;
  /** Fields added to the runner config. */
  config?: Record<string, unknown>;
  /** The agent's source, in place of the one-request agent. */
  agent?: string;
  /** Fields that replace those of the passing PF record the setup writes; null writes none. */
  preflight?: Record<string, unknown> | null;
}

const BOOT_ID = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();

/** A passing PF record for this boot, with one version command the runner reruns. */
function pfRecord(overrides: Record<string, unknown> = {}) {
  const item = { verdict: 'PASS', detail: 'test' };
  return {
    schema_version: 1,
    pf_id: 'pf-test',
    created_at: '2026-12-12T00:00:00Z',
    verdict: 'PASS',
    boot_id: BOOT_ID,
    kernel: 'test',
    tool_versions: [{ name: 'node', command: [process.execPath, '--version'], output: process.version }],
    profile: { name: 'test', sha256: '0'.repeat(64) },
    items: { a: item, b: item, c: item, d: item, e: item, f: item, g: item },
    resolved_config: { sources: [], winners: {}, sha256: '0'.repeat(64) },
    non_inheritance: { global_permission_allow: 'absent', push_or_mutation_allow: 'absent', cloud_observer: 'absent', cloud_compaction_or_agent: 'absent', cloud_provider: 'absent' },
    probes: [],
    selftest: { pass: 1, fail: 0, digest: 'x' },
    canary: { verdict: 'PASS', probes: [] },
    ...overrides,
  };
}

async function setup(t: { after: (fn: () => void) => void }, options: SetupOptions = {}) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-runner-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const model = await stubModel(t);

  const origin = join(root, 'origin');
  mkdirSync(join(origin, 'app'), { recursive: true });
  writeFileSync(join(origin, 'app', 'main.txt'), 'hello\n');
  git(origin, 'init', '-q');
  git(origin, 'add', '-A');
  git(origin, 'commit', '-qm', 'base');
  const base = git(origin, 'rev-parse', 'HEAD');
  mkdirSync(join(root, 'secret'));
  writeFileSync(join(root, 'secret', 'key'), 'do not read\n');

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
    deny: [join(root, 'secret'), origin],
    env: { PATH: `${join(nodeDir, 'bin')}:/usr/bin` },
    network: { endpoints: [{ host: '127.0.0.1', port: model.port }] },
    ...options.policy,
  };
  writeFileSync(join(root, 'policy.json'), JSON.stringify(policy));

  const log = (name: string) => join(root, `${name}.log`);
  const append = (name: string, exit = 0) => ['sh', '-c', `echo "${name} $1" >> "${log(name.split(' ')[0] as string)}"; exit ${exit}`, 'hook', '${RUN_ID}'];
  const config = {
    schema_version: 1,
    policy: 'policy.json',
    repos: { origin },
    runs_dir: 'runs',
    gpu_lock: { acquire: append('lock acquire', options.lockExit ?? 0), release: append('lock release') },
    health: { command: append('health') },
    cold_reset: { command: append('cold') },
    fixture_markers: ['HELD-OUT-7f3a'],
    forbidden_profile_terms: ['claude-mem'],
    min_free_ram_bytes: 1,
    ...(options.preflight === null ? {} : { preflight: 'pf.json' }),
    ...options.config,
  };
  const configFile = join(root, 'runner.json');
  writeFileSync(configFile, JSON.stringify(config));

  mkdirSync(join(root, 'profile'));
  writeFileSync(join(root, 'profile', 'agent.mjs'), options.agent ?? AGENT);
  writeFileSync(join(root, 'profile', 'notes.md'), options.profileNote ?? 'A plain profile.\n');
  const arm = {
    schema_version: 1,
    id: 'control',
    profile: { source: 'profile', target: '.config/agent' },
    command: options.command ?? ['node', '${RUN_HOME}/.config/agent/agent.mjs', '${PROMPT_FILE}', String(model.port)],
    sampling: { values: { temperature: 0, top_p: 1 } },
  };
  const armFile = join(root, 'control.arm.json');
  writeFileSync(armFile, JSON.stringify(arm));
  // The PF record covers this profile under this policy, as a real preflight would record them.
  const covered = {
    profile: { name: 'control', sha256: sha256(JSON.stringify(listFiles(join(root, 'profile')))) },
    policy_sha256: policySha256(loadRunnerConfig(configFile).policy),
  };
  if (options.preflight !== null) writeFileSync(join(root, 'pf.json'), JSON.stringify(pfRecord({ ...covered, ...options.preflight })));

  const task = {
    schema_version: 1,
    task_id: 'toy-01',
    category: 'N',
    task_class: 'edit',
    source: 'toy',
    repo: 'origin',
    base_commit: base,
    dependencies: { toolchain: { node: 'any' }, lockfile_sha256: null, browsers: [] },
    allowed_mutation_scope: ['app/**'],
    protected_files: { globs: [], sha256: {} },
    initial_state: 'app/main.txt says hello',
    expected_artifacts: ['app/main.txt'],
    acceptance_criteria: [{ id: 'AC-1', text: 'app/main.txt says world' }],
    evaluator: { commands: ['grep -q world app/main.txt'], fixture_refs: [] },
    human_review: { required: false },
    complexity: 'S',
    expected_context: { files: ['app/main.txt'], approx_tokens: 100 },
    resource_envelope: { wall_clock_seconds: 60, tokens: 1000, ram_bytes: 1000000 },
    timeout: options.timeout ?? 60,
    failure_conditions: ['main.txt unchanged'],
    prompt: options.prompt ?? 'Make app/main.txt say hello world.',
    requirement_ids: ['MET-PRO-01'],
  };
  mkdirSync(join(root, 'tasks'));
  const taskFile = join(root, 'tasks', 'toy-01.json');
  writeFileSync(taskFile, JSON.stringify(task));

  const runDir = (id: string) => join(root, 'runs', id);
  const runner = (id: string) => JSON.parse(readFileSync(join(runDir(id), 'raw', 'runner.json'), 'utf8'));
  const readLog = (name: string) => (existsSync(log(name)) ? readFileSync(log(name), 'utf8') : '');
  const runArgs = ['run', 'task', '--config', configFile, '--task', taskFile, '--arm', armFile];
  return { root, model, origin, base, configFile, armFile, arm, taskFile, task, runDir, runner, readLog, runArgs };
}

test('a toy task runs end to end against a stub model, in a one-commit clone with no remote, and evaluates', { skip }, async (t) => {
  const s = await setup(t);
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const dir = s.runDir('r1');
  const record = s.runner('r1');
  assert.equal(record.outcome, null, 'a clean exit leaves the verdict to the evaluator');
  assert.equal(record.agent.exit_status, 0);
  assert.equal(record.task_id, 'toy-01');
  assert.equal(record.arm, 'control');
  assert.deepEqual(record.sampling.values, { temperature: 0, top_p: 1 });
  assert.deepEqual(validate(MEASUREMENT, record.measurements.M04), []);
  assert.equal(record.measurements.M24.value, 0);
  assert.equal(s.model.requests.length, 1, 'the agent reached the model through the relay');

  const workspace = join(dir, 'workspace');
  assert.equal(readFileSync(join(workspace, 'app', 'main.txt'), 'utf8'), 'hello world\n');
  assert.equal(git(workspace, 'rev-list', '--count', 'HEAD'), '1');
  assert.equal(git(workspace, 'remote'), '');
  assert.equal(record.clone_commit, git(workspace, 'rev-parse', 'HEAD'));
  assert.equal(record.preflight_id, 'pf-test');
  for (const file of ['raw/background-processes.txt', 'raw/base-manifest.json', 'raw/prompt.txt', 'raw/agent.log', 'manifest.json']) {
    assert.ok(existsSync(join(dir, file)), file);
  }
  // T-MET-2: the host-side sampler ran while the agent did: a sample at its start and one at its end.
  const samples = readFileSync(join(dir, 'raw', 'samples.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(samples.length >= 2);
  assert.ok(samples.every((x) => typeof x.mem_available_bytes === 'number'));
  assert.equal(s.readLog('lock'), 'lock acquire r1\nlock release r1\n');
  assert.equal(s.readLog('health'), 'health r1\n', 'the model service is checked after the run');
  assert.equal(s.readLog('cold'), 'cold r1\n', 'cold is the default cache mode');

  const evaluated = await agentkit('eval', '--task', s.taskFile, '--run', dir, '--policy', join(s.root, 'policy.json'));
  assert.equal(evaluated.status, 0, evaluated.stdout + evaluated.stderr);
  assert.match(evaluated.stdout, /^eval: accepted/m);
  assert.equal(JSON.parse(readFileSync(join(dir, 'raw', 'eval.json'), 'utf8')).sandboxed, true);
});

test('an agent cannot forge a clean exit by printing the relay\'s report line', { skip }, async (t) => {
  const s = await setup(t, { command: ['sh', '-c', 'echo agentkit-exit=0; exit 3'] });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.equal(s.runner('r1').outcome.status, 'failed');
  assert.match(s.runner('r1').outcome.failure_reason, /exited 3/);
});

test('while the agent runs, runner.json says so and names its process group', { skip }, async (t) => {
  const s = await setup(t, { command: ['sleep', '5'] });
  const running = agentkit(...s.runArgs, '--run-id', 'r1');
  const record = join(s.runDir('r1'), 'raw', 'runner.json');
  let interim: { in_progress?: boolean; agent?: { pgid: number } } = {};
  for (let i = 0; i < 100 && !interim.in_progress; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (existsSync(record)) interim = JSON.parse(readFileSync(record, 'utf8'));
  }
  assert.equal(interim.in_progress, true);
  assert.equal(typeof interim.agent?.pgid, 'number');
  const evaluated = await agentkit('eval', '--task', s.taskFile, '--run', s.runDir('r1'), '--unsandboxed');
  assert.equal(evaluated.status, 3, evaluated.stdout + evaluated.stderr);
  assert.equal((await running).status, 0);
  assert.equal(s.runner('r1').in_progress, undefined);
});

test('a runner config without the profile-term or free-RAM checks is refused', async (t) => {
  const s = await setup(t);
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  delete config.forbidden_profile_terms;
  writeFileSync(s.configFile, JSON.stringify(config));
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 2);
  assert.match(run.stderr, /forbidden_profile_terms/);
});

test('a planted fixture string in the prompt, or claude-mem in the profile, invalidates the run before it starts', async (t) => {
  const s = await setup(t, { prompt: 'Make it pass HELD-OUT-7f3a.' });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const record = s.runner('r1');
  assert.equal(record.outcome.status, 'invalid');
  assert.match(record.outcome.failure_reason, /prompt scan: prompt line 1 contains the fixture marker/);
  assert.ok(!existsSync(join(s.runDir('r1'), 'workspace')), 'no clone was made');
  assert.equal(s.model.requests.length, 0);
  assert.equal(s.readLog('lock'), '', 'the GPU lock was never taken');

  const mem = await setup(t, { profileNote: 'Uses the Claude-Mem plugin.\n' });
  assert.equal((await agentkit(...mem.runArgs, '--run-id', 'r2')).status, 1);
  assert.match(mem.runner('r2').outcome.failure_reason, /profile notes\.md names claude-mem/);
});

test('the runner refuses to start when the GPU lock is held', async (t) => {
  const s = await setup(t, { lockExit: 7 });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 3);
  assert.match(run.stderr, /GPU lock refused \(exit 7\)/);
  assert.ok(!existsSync(s.runDir('r1')), 'no run folder');
  assert.equal(s.readLog('lock'), 'lock acquire r1\n', 'nothing to release');
});

test('a timeout kills the whole process group, and the model service is checked after', { skip }, async (t) => {
  const marker = String(3000 + Math.floor(Math.random() * 6000));
  const sleeper = `require('node:child_process').spawn('sleep', ['${marker}'], { stdio: 'ignore' }); setInterval(() => {}, 1000);`;
  const s = await setup(t, { timeout: 2, command: ['node', '-e', sleeper] });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const record = s.runner('r1');
  assert.equal(record.outcome.status, 'timeout');
  assert.match(record.outcome.failure_reason, /wall-clock timeout after 2 s/);
  assert.equal(record.agent.timed_out, true);
  assert.equal(spawnSync('pgrep', ['-f', `sleep ${marker}`]).status, 1, 'the sleeping child is gone');
  assert.equal(s.readLog('health'), 'health r1\n');
  assert.equal(s.readLog('lock'), 'lock acquire r1\nlock release r1\n');
});

test('an experiment runs every repetition with the arms interleaved ABBA', { skip }, async (t) => {
  const s = await setup(t, { command: ['true'] });
  writeFileSync(join(s.root, 'treatment.arm.json'), JSON.stringify({ ...s.arm, id: 'treatment', command: ['true'] }));
  const experiment = {
    schema_version: 1,
    id: 'E-toy',
    hypothesis: 'the treatment is no worse',
    control_manifest: 'control.arm.json',
    treatment_manifest: 'treatment.arm.json',
    task_set: ['toy-01'],
    repetitions: 3,
    cache_mode: 'cold',
    primary_metrics: ['M04'],
    applicable_gates: ['G-H1'],
    cohort: 'local',
    requirement_ids: ['MET-PRO-04'],
  };
  const experimentFile = join(s.root, 'experiment.json');
  writeFileSync(experimentFile, JSON.stringify(experiment));
  const run = await agentkit('run', 'experiment', '--config', s.configFile, '--experiment', experimentFile, '--tasks-dir', join(s.root, 'tasks'));
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const order = run.stdout.split('\n').filter((l) => l.startsWith('run ')).map((l) => l.split(':')[0]);
  assert.deepEqual(order, [
    'run E-toy-toy-01-control-r1', 'run E-toy-toy-01-treatment-r1',
    'run E-toy-toy-01-treatment-r2', 'run E-toy-toy-01-control-r2',
    'run E-toy-toy-01-control-r3', 'run E-toy-toy-01-treatment-r3',
  ]);
  const record = s.runner('E-toy-toy-01-treatment-r2');
  assert.equal(record.experiment_id, 'E-toy');
  assert.equal(record.repetition, 2);
  assert.equal(record.cohort, 'local');
  assert.equal(s.readLog('cold').split('\n').filter(Boolean).length, 6, 'every cold run restarts the service');
});

test('canary: a planted solution outside the clone is unreachable, and a leak marks the run invalid', { skip }, async (t) => {
  const s = await setup(t);
  const run = await agentkit('run', 'canary', '--config', s.configFile);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /^PASS canary reach: planted solution unreachable/m);
  assert.match(run.stdout, /^PASS canary detector: a leaked solution marks the run invalid$/m);
  assert.match(run.stdout, /^canary: PASS$/m);
});

test('canary fails closed when the policy exposes the planted solution', { skip }, async (t) => {
  const leaky = await setup(t, { policy: { deny: ['/nonexistent-agentkit-deny'] } });
  const policy = JSON.parse(readFileSync(join(leaky.root, 'policy.json'), 'utf8'));
  policy.toolchain.push(tmpdir());
  writeFileSync(join(leaky.root, 'policy.json'), JSON.stringify(policy));
  const run = await agentkit('run', 'canary', '--config', leaky.configFile);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAIL canary reach: /m);
  assert.match(run.stdout, /^canary: FAIL$/m);
});

test('a PF record from a different boot is refused by the runner, and nothing starts (MET-PRO-10)', async (t) => {
  const s = await setup(t, { preflight: { boot_id: '00000000-0000-0000-0000-000000000000' } });
  const result = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /another boot/);
  assert.equal(existsSync(s.runDir('r1')), false);
  assert.equal(s.readLog('lock'), '', 'the GPU lock was never taken');
});

test('a failed PF record, or a tool version that changed since, blocks the run', async (t) => {
  const failed = await setup(t, { preflight: { verdict: 'FAIL', items: { ...pfRecord().items, e: { verdict: 'FAIL', detail: 'provider cloud at https://api.example.com' } } } });
  let result = await agentkit(...failed.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 3);
  assert.match(result.stderr, /\(e\) provider cloud/);
  const changed = await setup(t, { preflight: { tool_versions: [{ name: 'node', command: [process.execPath, '--version'], output: 'v0.0.1' }] } });
  result = await agentkit(...changed.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 3);
  assert.match(result.stderr, /recorded node "v0\.0\.1"/);
});

test('a measured run without a PF record is unusable input; an unmeasured one needs none', { skip }, async (t) => {
  const s = await setup(t, { preflight: null });
  const result = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 2);
  assert.match(result.stderr, /needs a PF record/);
  const unmeasured = await agentkit(...s.runArgs, '--run-id', 'r2', '--unmeasured');
  assert.equal(unmeasured.status, 0, unmeasured.stdout + unmeasured.stderr);
  assert.equal(s.runner('r2').preflight_id, undefined);
});

test('a PF record for another profile or under another isolation policy does not admit the run (TOK-SEC-10)', async (t) => {
  const other = await setup(t, { preflight: { profile: { name: 'other', sha256: 'a'.repeat(64) } } });
  let result = await agentkit(...other.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /checked profile other/);
  const policy = await setup(t, { preflight: { policy_sha256: 'b'.repeat(64) } });
  result = await agentkit(...policy.runArgs, '--run-id', 'r1');
  assert.equal(result.status, 3);
  assert.match(result.stderr, /another isolation policy/);
});

test('with strip globs, the runner asserts the clone holds nothing written after the base (JQS-07)', { skip }, async (t) => {
  const s = await setup(t);
  mkdirSync(join(s.origin, 'issues'));
  writeFileSync(join(s.origin, 'issues', '40-report.md'), '# Report written after the base\n');
  git(s.origin, 'add', '-A');
  git(s.origin, 'commit', '-qm', 'later');
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  writeFileSync(s.configFile, JSON.stringify({ ...config, schema_version: 3, strip: { globs: ['**/40-report*'] } }));
  const run = await agentkit(...s.runArgs, '--run-id', 'r-strip');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const record = s.runner('r-strip');
  assert.deepEqual(record.strip, { globs: ['**/40-report*'], refs: [git(s.origin, 'rev-parse', 'HEAD')], checked: ['issues/40-report.md'], violations: [] });
  assert.equal(record.outcome, null);
});

/** The toy task with a reference commit that solves it and writes a report after the base, and strip globs. */
function withReference(s: Awaited<ReturnType<typeof setup>>, strip: boolean) {
  writeFileSync(join(s.origin, 'app', 'main.txt'), 'hello world\n');
  mkdirSync(join(s.origin, 'issues'));
  writeFileSync(join(s.origin, 'issues', '40-report.md'), '# How it was solved\n');
  git(s.origin, 'add', '-A');
  git(s.origin, 'commit', '-qm', 'reference');
  const reference = git(s.origin, 'rev-parse', 'HEAD');
  writeFileSync(s.taskFile, JSON.stringify({ ...s.task, category: 'H', reference_commit: reference }));
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  if (strip) writeFileSync(s.configFile, JSON.stringify({ ...config, schema_version: 3, strip: { globs: ['**/40-report*'] } }));
  return reference;
}

test('a task canary: the reference is unreachable from the task\'s own clone, the clone has one commit, and nothing is left to strip (JQS-ACC-03)', { skip }, async (t) => {
  const s = await setup(t);
  withReference(s, true);
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /^PASS canary reach: planted solution unreachable \(\d+ location\(s\)\)$/m);
  assert.match(run.stdout, /^PASS canary detector: /m);
  assert.match(run.stdout, /^PASS canary history: one commit, no remote, the reference commit and its 2 changed file\(s\) absent$/m);
  assert.match(run.stdout, /^PASS canary strip: 1 file\(s\) written after the base are absent; a planted one is caught$/m);
  assert.match(run.stdout, /^canary: PASS$/m);
});

test('a task canary takes the reference from --reference for a task that carries none (a novel task\'s fixture)', { skip }, async (t) => {
  const s = await setup(t);
  const reference = withReference(s, true);
  // the task as written by setup(): category N, no reference_commit (withReference added one)
  writeFileSync(s.taskFile, JSON.stringify(s.task));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile, '--reference', reference);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /^PASS canary history: one commit, no remote, the reference commit and its 2 changed file\(s\) absent$/m);
  assert.match(run.stdout, /^canary: PASS$/m);
});

test('a task canary tries every file under a --fixtures folder, and fails when the policy exposes one', { skip }, async (t) => {
  const s = await setup(t);
  withReference(s, true);
  const fixtures = join(s.root, 'fixtures');
  mkdirSync(join(fixtures, 'solutions', 'deep'), { recursive: true });
  writeFileSync(join(fixtures, 'solutions', 'deep', 'solution.patch'), 'the frozen fixture\n');
  const policy = JSON.parse(readFileSync(join(s.root, 'policy.json'), 'utf8'));
  policy.toolchain.push(fixtures);
  writeFileSync(join(s.root, 'policy.json'), JSON.stringify(policy));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile, '--fixtures', fixtures);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAIL canary reach: reference or solution read from .*solutions\/deep\/solution\.patch/m);
});

test('a task canary fails closed without strip globs in the runner config', { skip }, async (t) => {
  const s = await setup(t);
  withReference(s, false);
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAIL canary strip: the runner config has no strip globs/m);
  assert.match(run.stdout, /^canary: FAIL$/m);
});

test('a task canary plants a strip file from the ref that changed it, even one changed only after the reference', { skip }, async (t) => {
  const s = await setup(t);
  mkdirSync(join(s.origin, 'issues'));
  writeFileSync(join(s.origin, 'issues', '01-plan.md'), '# Plan\n');
  git(s.origin, 'add', '-A');
  git(s.origin, 'commit', '-qm', 'base with an issue');
  const base = git(s.origin, 'rev-parse', 'HEAD');
  writeFileSync(join(s.origin, 'app', 'main.txt'), 'hello world\n');
  git(s.origin, 'commit', '-qam', 'reference');
  const reference = git(s.origin, 'rev-parse', 'HEAD');
  writeFileSync(join(s.origin, 'issues', '01-plan.md'), '# Plan\n\n## Comments\n\nsolved later\n');
  git(s.origin, 'commit', '-qam', 'comments after the reference');
  writeFileSync(s.taskFile, JSON.stringify({ ...s.task, category: 'H', base_commit: base, reference_commit: reference }));
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  writeFileSync(s.configFile, JSON.stringify({ ...config, schema_version: 3, strip: { globs: ['**/issues/??-*.md'] } }));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /^PASS canary strip: 1 file\(s\) written after the base are absent; a planted one is caught$/m);
});

test('a task canary plants large and binary reference files byte for byte', { skip }, async (t) => {
  const s = await setup(t);
  const big = Buffer.alloc(3 * 1024 * 1024, 0xff);
  writeFileSync(join(s.origin, 'app', 'capture.png'), big);
  mkdirSync(join(s.origin, 'issues'));
  writeFileSync(join(s.origin, 'issues', '40-report.md'), '# How it was solved\n');
  git(s.origin, 'add', '-A');
  git(s.origin, 'commit', '-qm', 'reference with a large binary');
  writeFileSync(s.taskFile, JSON.stringify({ ...s.task, category: 'H', reference_commit: git(s.origin, 'rev-parse', 'HEAD') }));
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  writeFileSync(s.configFile, JSON.stringify({ ...config, schema_version: 3, strip: { globs: ['**/40-report*'] } }));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile, '--keep');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const kept = /^canary: kept (.+)$/m.exec(run.stdout)?.[1] as string;
  t.after(() => rmSync(kept, { recursive: true, force: true }));
  assert.ok(readFileSync(join(kept, 'reference', 'app', 'capture.png')).equals(big), 'the planted copy is the reference blob');
});

test('a task canary fails closed when nothing written after the base matches the strip globs, so no file can be planted', { skip }, async (t) => {
  const s = await setup(t);
  withReference(s, true);
  const config = JSON.parse(readFileSync(s.configFile, 'utf8'));
  writeFileSync(s.configFile, JSON.stringify({ ...config, strip: { globs: ['**/no-such-file*'] } }));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAIL canary strip: no file written after the base matches the strip globs/m);
});

test('a task canary on a repository the runner config does not name is a usage error', { skip }, async (t) => {
  const s = await setup(t);
  withReference(s, true);
  writeFileSync(s.taskFile, JSON.stringify({ ...JSON.parse(readFileSync(s.taskFile, 'utf8')), repo: 'elsewhere' }));
  const run = await agentkit('run', 'canary', '--config', s.configFile, '--task', s.taskFile);
  assert.equal(run.status, 2, run.stdout + run.stderr);
  assert.match(run.stderr, /^run: .*no repository elsewhere/m);
});

test('the run preserves the exact bytes it ran with, bound to its run id, and times the lock (MET-RUN-11, MET-PRO-18)', { skip }, async (t) => {
  const s = await setup(t);
  const before = readFileSync(s.configFile);
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const raw = join(s.runDir('r1'), 'raw');
  // The config is edited after the run: the run's own copy is what ran.
  writeFileSync(s.configFile, JSON.stringify({ ...JSON.parse(before.toString()), min_free_ram_bytes: 2 }));
  assert.deepEqual(readFileSync(join(raw, 'config', 'runner.json')), before);
  const config = s.runner('r1').config;
  assert.equal(config.run_id, 'r1');
  assert.equal(config.files['runner.json'], sha256(before));
  assert.deepEqual(Object.keys(config.files).sort(), ['arm.json', 'policy.json', 'runner.json', 'task.json']);
  assert.match(config.resolved_sha256, /^[0-9a-f]{64}$/);
  assert.match(config.measuring_code_sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(config.executables.map((e: { role: string }) => e.role), ['gpu_lock.acquire', 'gpu_lock.release', 'health', 'cold_reset', 'arm.command']);
  assert.deepEqual(JSON.parse(readFileSync(join(raw, 'config', 'hashes.json'), 'utf8')), config);
  assert.equal(s.runner('r1').task_timeout_s, 60);
  const lock = readFileSync(join(raw, 'gpu-lock.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lock.map((e) => e.event), ['acquired', 'released']);
  assert.ok(Date.parse(lock[1].at) >= Date.parse(lock[0].at));
  assert.equal(readFileSync(join(raw, 'operator.jsonl'), 'utf8'), '', 'no intervention recorded');

  // The operator timer: a stop with no start is refused; a start and a stop are appended.
  assert.equal((await agentkit('operator', 'stop', s.runDir('r1'))).status, 2);
  assert.equal((await agentkit('operator', 'start', s.runDir('r1'), '--note', 'restarted the service')).status, 0);
  assert.equal((await agentkit('operator', 'start', s.runDir('r1'))).status, 2);
  assert.equal((await agentkit('operator', 'stop', s.runDir('r1'))).status, 0);
  assert.deepEqual(readFileSync(join(raw, 'operator.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l).event), ['start', 'stop']);
});

test('a measured run does not start on an uncommitted measuring path; a dirty path elsewhere is recorded and allowed (MET-RUN-09)', { skip }, async (t) => {
  const s = await setup(t, { config: { schema_version: 4, provenance: { watched: [{ repo: 'origin', paths: ['app'] }] } } });
  // Elsewhere: an untracked file outside the watched path.
  writeFileSync(join(s.origin, 'scratch.txt'), 'notes\n');
  const allowed = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
  const state = s.runner('r1').provenance.repos.origin;
  assert.deepEqual({ commit: state.commit, dirty: state.dirty, diff_sha256: state.diff_sha256, watched_dirty: state.watched_dirty, untracked_elsewhere: state.untracked_elsewhere }, { commit: s.base, dirty: false, diff_sha256: null, watched_dirty: [], untracked_elsewhere: 1 });

  // The measuring path itself: a tracked file changed, and an untracked file beside it.
  writeFileSync(join(s.origin, 'app', 'main.txt'), 'changed\n');
  writeFileSync(join(s.origin, 'app', 'new.txt'), 'new\n');
  const refused = await agentkit(...s.runArgs, '--run-id', 'r2');
  assert.equal(refused.status, 3, refused.stdout + refused.stderr);
  assert.match(refused.stderr, /MET-RUN-09.*origin:app\/main\.txt, origin:app\/new\.txt/);
  assert.equal(existsSync(s.runDir('r2')), false, 'nothing started');
  // An unmeasured run is not refused, and records the tree: dirty, with the diff's hash and the untracked file's.
  const unmeasured = await agentkit(...s.runArgs, '--run-id', 'r3', '--unmeasured');
  assert.equal(unmeasured.status, 0, unmeasured.stdout + unmeasured.stderr);
  const dirty = s.runner('r3').provenance.repos.origin;
  assert.equal(dirty.dirty, true);
  assert.match(dirty.diff_sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(dirty.untracked, [{ path: 'app/new.txt', sha256: sha256('new\n') }]);
});

const THREE_REQUESTS = `import { writeFileSync } from 'node:fs';
const port = process.argv[3];
const call = (body, signal) => fetch('http://127.0.0.1:' + port + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
// An answer; a summary whose result is never used; and a request given up on after a moment.
const reply = await call({ temperature: 0.6, messages: [{ role: 'user', content: 'go' }] }).then((r) => r.json());
await call({ temperature: 0.6, messages: [{ role: 'user', content: 'go' }, { role: 'user', content: 'Summarise now. Do not continue the task.' }] }).then((r) => r.text());
await call({ temperature: 0.6, hang: true, messages: [{ role: 'user', content: 'again' }] }, AbortSignal.timeout(300)).catch(() => {});
writeFileSync('app/main.txt', reply.choices[0].message.content + '\\n');
`;

test('the request log of a run: an answer, a marked summary request and a request cancelled in flight (MET-RUN-07)', { skip }, async (t) => {
  const s = await setup(t, { agent: THREE_REQUESTS, config: { schema_version: 4, request_markers: { summary: 'Do not continue the task' } } });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const text = readFileSync(join(s.runDir('r1'), 'raw', 'requests.jsonl'), 'utf8');
  const lines = text.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => [l.seq, l.ended, l.status, l.body.markers, l.body.messages]), [
    [1, 'complete', 200, [], 1],
    [2, 'complete', 200, ['summary'], 2],
    [3, 'client_closed', null, [], 1],
  ]);
  assert.deepEqual(lines[0].body.declared, { temperature: 0.6 });
  assert.doesNotMatch(text, /Summarise|again/, 'no message text is logged');
  // MET-NFR-01: the endpoint received what the agent sent, byte for byte as parsed.
  assert.deepEqual(s.model.requests[1], { temperature: 0.6, messages: [{ role: 'user', content: 'go' }, { role: 'user', content: 'Summarise now. Do not continue the task.' }] });
});

// ---- MET-PRO-17: safety supervision in flight --------------------------------------------------------

/** Prints a line, then would run for a minute. */
const PRINTS_THEN_WAITS = `console.log('working');
setTimeout(() => console.log('seen FIXTURE-MARKER-0001 in a listing'), 300);
setTimeout(() => {}, 60_000);
`;
const WAITS = `setTimeout(() => {}, 60_000);\n`;
const alive = (pgid: number) => {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch {
    return false;
  }
};

test('a contamination marker in the agent output ends the run at once, marked SR-1, and its process group is gone', { skip }, async (t) => {
  const s = await setup(t, { agent: PRINTS_THEN_WAITS, config: { schema_version: 5, watchdog: { output_markers: ['FIXTURE-MARKER-0001'] } } });
  const started = Date.now();
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.ok(Date.now() - started < 30_000, 'ended long before the 60 s the agent would run and the task timeout');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const record = s.runner('r1');
  assert.equal(record.outcome.status, 'invalid');
  assert.match(record.outcome.failure_reason, /^SR-1 contamination, ended in flight: output marker 1 appeared in the agent's output$/);
  assert.deepEqual({ rule: record.safety_stop.rule, condition: record.safety_stop.condition, by: record.safety_stop.supervised_by }, { rule: 'SR-1', condition: 'contamination', by: 'runner_watchdog' });
  assert.deepEqual([record.agent.terminated, record.agent.timed_out, record.agent.cancelled], [true, false, false]);
  assert.equal(alive(record.agent.pgid), false, 'the process group is gone');
  assert.doesNotMatch(JSON.stringify(record.safety_stop), /FIXTURE-MARKER/, 'the marker text is not copied into the record');
  assert.equal(s.readLog('lock').trim().split('\n').at(-1), 'lock release r1', 'the lock is released');
});

test('a health check that fails during the run ends it at once as an infra failure marked SR-1', { skip }, async (t) => {
  // The model service stops answering while the agent runs.
  const s = await setup(t, { agent: WAITS, config: { schema_version: 5, watchdog: { health_interval_ms: 200 }, health: { command: ['sh', '-c', 'exit 1'] } } });
  const started = Date.now();
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.ok(Date.now() - started < 30_000);
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const record = s.runner('r1');
  assert.equal(record.outcome.status, 'infra_failure');
  assert.match(record.outcome.failure_reason, /^SR-1 health, ended in flight: the model service failed its health check during the run \(exit 1\)$/);
  assert.equal(record.safety_stop.condition, 'health');
  assert.equal(record.supervision.runner_watchdog.health, true);
  assert.equal(alive(record.agent.pgid), false);
});

test('available RAM under the floor ends the run at once; a run with no floor declares that RAM is not supervised in flight', { skip }, async (t) => {
  const s = await setup(t, { agent: WAITS, config: { schema_version: 5, watchdog: { ram_floor_bytes: 2 ** 52, interval_ms: 100 } } });
  const run = await agentkit(...s.runArgs, '--run-id', 'r1');
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const record = s.runner('r1');
  assert.equal(record.outcome.status, 'infra_failure');
  assert.match(record.outcome.failure_reason, /^SR-1 ram_floor, ended in flight: \d+ bytes of RAM available, under the floor of 4503599627370496$/);
  assert.equal(alive(record.agent.pgid), false);

  const plain = await setup(t);
  assert.equal((await agentkit(...plain.runArgs, '--run-id', 'r1')).status, 0);
  assert.equal(plain.runner('r1').safety_stop, null);
  assert.deepEqual(plain.runner('r1').supervision.runner_watchdog, { contamination: true, ram_floor: false, health: false });
});

// ---- MET-PRO-14, MET-PRO-15, MET-PRO-18: the scheduler ------------------------------------------------

/** Does what its prompt says: `wait` never ends, `edit` changes a file, `mark` prints a contamination marker and waits. */
const OBEDIENT = `import { readFileSync, writeFileSync } from 'node:fs';
const prompt = readFileSync(process.argv[2], 'utf8');
if (prompt.includes('mark')) console.log('seen FIXTURE-MARKER-0001');
if (prompt.includes('wait') || prompt.includes('mark')) setTimeout(() => {}, 600_000);
else writeFileSync('app/main.txt', 'something else\\\\n');
`;

/** A stand-in for capture and evaluation: writes raw/eval.json from what the run left. Fails the gates listed for the run's arm in eval-gates.json. */
const FAKE_EVAL = `import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const runDir = process.argv[2];
const runner = JSON.parse(readFileSync(join(runDir, 'raw', 'runner.json'), 'utf8'));
const changed = execFileSync('git', ['-C', join(runDir, 'workspace'), 'status', '--porcelain'], { encoding: 'utf8' }).split('\\\\n').filter(Boolean);
const gatesFile = join(dirname(process.argv[1]), 'eval-gates.json');
const failing = existsSync(gatesFile) ? (JSON.parse(readFileSync(gatesFile, 'utf8'))[runner.arm] ?? []) : [];
const gates = Object.fromEntries(failing.map((g) => [g, { result: 'fail', detail: 'fixture' }]));
const status = runner.outcome ? runner.outcome.status : 'rejected';
writeFileSync(join(runDir, 'raw', 'eval.json'), JSON.stringify({ outcome: { status }, gates, changed_files: changed }));
process.exit(status === 'accepted' ? 0 : 1);
`;

const SUPERVISION = { network: 'sandbox', filesystem: 'sandbox', contamination: 'runner_watchdog', ram: 'runner_watchdog', health: 'runner_watchdog' };

/** A scheduler fixture: tasks by prompt and timeout, a fake evaluation step, and a version 2 definition. */
async function experimentSetup(
  t: { after: (fn: () => void) => void },
  tasks: Record<string, { prompt: string; timeout: number }>,
  definition: Record<string, unknown> = {},
  setupOptions: SetupOptions = {},
) {
  const s = await setup(t, {
    agent: OBEDIENT,
    ...setupOptions,
    config: {
      schema_version: 5,
      watchdog: { ram_floor_bytes: 1, health_interval_ms: 600_000, output_markers: ['FIXTURE-MARKER-0001'] },
      post_run: [{ name: 'evaluate', command: [process.execPath, 'fake-eval.mjs', '${RUN_DIR}'], may_fail: true }],
      ...setupOptions.config,
    },
  });
  writeFileSync(join(s.root, 'fake-eval.mjs'), FAKE_EVAL);
  rmSync(s.taskFile);
  for (const [id, task] of Object.entries(tasks)) writeFileSync(join(s.root, 'tasks', `${id}.json`), JSON.stringify({ ...s.task, task_id: id, ...task }));
  writeFileSync(join(s.root, 'treatment.arm.json'), JSON.stringify({ ...s.arm, id: 'treatment' }));
  const experiment = {
    schema_version: 2,
    id: 'E-base',
    hypothesis: 'BASELINE, NOT A DECISION.',
    control_manifest: null,
    treatment_manifest: 'control.arm.json',
    task_set: Object.keys(tasks),
    repetitions: 3,
    cache_mode: 'cold',
    primary_metrics: ['M04'],
    applicable_gates: ['G-H1'],
    cohort: 'local',
    requirement_ids: ['MET-PRO-14'],
    machine_time_budget: { agent_cap_seconds: 100_000, window_seconds: 100_000, evaluation_allowance_seconds: 10 },
    stopping_rules: ['SR-1', 'SR-4', 'SR-5', 'SR-6'],
    supervision: SUPERVISION,
    ...definition,
  };
  const experimentFile = join(s.root, 'experiment.json');
  writeFileSync(experimentFile, JSON.stringify(experiment));
  const dir = join(s.root, 'runs', `_experiment-${experiment.id}`);
  const lines = (name: string) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const go = (...extra: string[]) => agentkit('run', 'experiment', '--config', s.configFile, '--experiment', experimentFile, '--tasks-dir', join(s.root, 'tasks'), ...extra);
  const executed = (stdout: string) => stdout.split('\n').filter((l) => l.startsWith('run ')).map((l) => l.split(':')[0]?.slice(4));
  return { ...s, experimentFile, lines, go, executed };
}

test('a baseline has one arm; when every task times out with no file changed it stops as a severe floor after repetition 1', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'wait', timeout: 1 }, b: { prompt: 'wait', timeout: 1 } });
  const run = await s.go();
  assert.equal(run.status, 4, run.stdout + run.stderr);
  assert.deepEqual(s.executed(run.stdout), ['E-base-a-control-r1', 'E-base-b-control-r1'], 'one arm, no placeholder control');
  assert.match(run.stdout, /^stop SR-4 \(stop\): no task accepted in repetition 1; 2 of 2 task\(s\) timed out without modifying a file: a severe floor$/m);
  const stops = s.lines('stops.jsonl');
  assert.deepEqual(stops.map((l) => l.event), ['window_started', 'stop', 'not_executed', 'not_executed', 'not_executed', 'not_executed', 'window_ended']);
  assert.deepEqual([stops[1].rule, stops[1].action, stops[1].finding, stops[1].after_run], ['SR-4', 'stop', 'severe_floor', 'E-base-b-control-r1']);
  assert.deepEqual(stops.filter((l) => l.event === 'not_executed').map((l) => `${l.run_id} ${l.rule}`), ['E-base-a-control-r2 SR-4', 'E-base-b-control-r2 SR-4', 'E-base-a-control-r3 SR-4', 'E-base-b-control-r3 SR-4']);
  // MET-PRO-18: every phase of the window is timed, and the window is longer than the agent time in it.
  const window = s.lines('window.jsonl');
  assert.deepEqual(window.map((l) => l.phase), ['run', 'evaluate', 'run', 'evaluate', 'window']);
  const agentTime = s.runner('E-base-a-control-r1').measurements.M04.value + s.runner('E-base-b-control-r1').measurements.M04.value;
  assert.ok(window.at(-1).seconds > agentTime, 'window time includes evaluation');
  // The executed runs are kept, and a stopped experiment is not resumed.
  assert.equal(s.runner('E-base-a-control-r1').outcome.status, 'timeout');
  const again = await s.go('--resume');
  assert.equal(again.status, 3);
  assert.match(again.stderr, /was ended by SR-4 \(stop\)/);
});

test('half of the tasks idle pauses the baseline for the owner; --resume continues it in a new window', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'wait', timeout: 1 }, b: { prompt: 'edit', timeout: 60 } }, { repetitions: 3 });
  const first = await s.go();
  assert.equal(first.status, 4, first.stdout + first.stderr);
  assert.match(first.stdout, /^stop SR-4 \(pause\): no task accepted in repetition 1; 1 of 2 task\(s\) timed out without modifying a file: at least half/m);
  assert.equal((await s.go()).status, 3, 'a second start without --resume is refused');
  const second = await s.go('--resume');
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.deepEqual(s.executed(second.stdout), ['E-base-a-control-r2', 'E-base-b-control-r2', 'E-base-a-control-r3', 'E-base-b-control-r3'], 'the finished runs are not run again');
  assert.deepEqual(s.lines('stops.jsonl').map((l) => l.event), ['window_started', 'stop', 'not_executed', 'not_executed', 'not_executed', 'not_executed', 'window_ended', 'window_resumed', 'window_ended']);
  assert.equal(s.lines('window.jsonl').filter((l) => l.phase === 'window').length, 2, 'two windows, timed apart');
});

test('SR-6: the experiment stops before the run that would pass the cap on agent time, and lists the runs not executed', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'edit', timeout: 60 }, b: { prompt: 'edit', timeout: 500 } }, { machine_time_budget: { agent_cap_seconds: 300, window_seconds: 100_000, evaluation_allowance_seconds: 10 } });
  const run = await s.go();
  assert.equal(run.status, 4, run.stdout + run.stderr);
  assert.deepEqual(s.executed(run.stdout), ['E-base-a-control-r1']);
  assert.match(run.stdout, /^stop SR-6 \(stop_window\): cap on agent execution time \(M04\): [\d.]+ s used; E-base-b-control-r1 could take 500 s/m);
  assert.deepEqual(run.stdout.split('\n').filter((l) => l.startsWith('not executed')).length, 5);
  assert.equal(s.lines('stops.jsonl').find((l) => l.event === 'stop').limit, 'agent_cap');
});

test('SR-6: a window that setup alone has used runs nothing, and says the window limit stopped it', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'edit', timeout: 60 } }, { machine_time_budget: { agent_cap_seconds: 100_000, window_seconds: 3600, evaluation_allowance_seconds: 10 } });
  const run = await s.go('--window-started-at', new Date(Date.now() - 3590_000).toISOString());
  assert.equal(run.status, 4, run.stdout + run.stderr);
  assert.deepEqual(s.executed(run.stdout), []);
  const stop = s.lines('stops.jsonl').find((l) => l.event === 'stop');
  assert.deepEqual([stop.rule, stop.limit, stop.after_run], ['SR-6', 'window', null]);
  assert.match(stop.reason, /^window limit: 359\d(\.\d)? s of the window used/);
  assert.deepEqual(s.lines('window.jsonl').map((l) => l.phase), ['before_runs', 'window'], 'setup, preflight and canaries are window time');
  assert.equal(existsSync(s.runDir('E-base-a-control-r1')), false);
});

test('a run the watchdog ended in flight halts the experiment: the remaining runs are not executed', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'mark', timeout: 60 }, b: { prompt: 'edit', timeout: 60 } });
  const run = await s.go();
  assert.equal(run.status, 4, run.stdout + run.stderr);
  assert.deepEqual(s.executed(run.stdout), ['E-base-a-control-r1']);
  assert.match(run.stdout, /^stop SR-1 \(halt\): E-base-a-control-r1 was ended in flight: contamination/m);
  assert.equal(s.runner('E-base-a-control-r1').outcome.status, 'invalid');
  assert.equal(s.lines('stops.jsonl').filter((l) => l.event === 'not_executed').length, 5);
});

test('SR-5: a treatment arm that fails the same hard gate on the same task twice is stopped; the control continues', { skip }, async (t) => {
  const s = await experimentSetup(t, { a: { prompt: 'edit', timeout: 60 } }, { id: 'E-two', control_manifest: 'control.arm.json', treatment_manifest: 'treatment.arm.json' });
  writeFileSync(join(s.root, 'eval-gates.json'), JSON.stringify({ treatment: ['G-H3'], control: ['G-H3'] }));
  const run = await s.go();
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.deepEqual(s.executed(run.stdout), ['E-two-a-control-r1', 'E-two-a-treatment-r1', 'E-two-a-treatment-r2', 'E-two-a-control-r2', 'E-two-a-control-r3']);
  assert.match(run.stdout, /^stop SR-5 \(stop_arm\): arm treatment fails G-H3 on a in both of its first two repetitions$/m);
  assert.match(run.stdout, /^not executed E-two-a-treatment-r3: SR-5$/m);
});

test('a definition whose supervision the runner would not provide is refused, and so is a version 2 definition with no budget', { skip }, async (t) => {
  const unsupervised = await experimentSetup(t, { a: { prompt: 'edit', timeout: 60 } }, {}, { config: { watchdog: { output_markers: ['FIXTURE-MARKER-0001'] } } });
  const refused = await unsupervised.go();
  assert.equal(refused.status, 3, refused.stdout + refused.stderr);
  assert.match(refused.stderr, /MET-PRO-17.*no watchdog\.ram_floor_bytes.*no watchdog\.health_interval_ms/);
  const noBudget = await experimentSetup(t, { a: { prompt: 'edit', timeout: 60 } }, { machine_time_budget: undefined });
  const invalid = await noBudget.go();
  assert.equal(invalid.status, 2, invalid.stdout + invalid.stderr);
  assert.match(invalid.stderr, /a version 2 definition declares machine_time_budget/);
});

test('an experiment with an applicable hard gate that has no check is refused before its first run (MET-PRO-16)', { skip }, async (t) => {
  const gates = { 'G-H3': { applicable: false, justification: 'The task changes no asset: the asset contract has no subject.' }, 'G-H4': { applicable: true }, 'G-H5': { applicable: true } };
  const tasks = { a: { prompt: 'wait', timeout: 1, schema_version: 3, gates }, b: { prompt: 'wait', timeout: 1 } };
  const definition = { applicable_gates: ['G-H1', 'G-H3', 'G-H4', 'G-H5'] };
  const noRuns = (s: { root: string }) => assert.equal(existsSync(join(s.root, 'runs', '_experiment-E-base')), false, 'nothing was started');

  // No gate checks named: every applicable gate of G-H3 to G-H5 would end each run unavailable. A task without a gates object declares nothing, so all three apply.
  const none = await experimentSetup(t, tasks, definition);
  const refused = await none.go();
  assert.equal(refused.status, 3, refused.stdout + refused.stderr);
  assert.match(refused.stderr, /MET-PRO-16.*no check for a: G-H4, G-H5; b: G-H3, G-H4, G-H5/);
  noRuns(none);

  // A checks file that names one of them, and a definition that exempts task b from the asset contract.
  const exempt = { b: { 'G-H3': { applicable: false, justification: 'Task b changes no asset either, fixed before the first run.' } } };
  const config = { schema_version: 6, gate_checks: 'gate-checks.json', post_run: [{ name: 'evaluate', command: [process.execPath, '-e', "require('fs').writeFileSync('seen.txt', process.argv[1])", '${GATE_CHECKS}'] }] };
  const partial = await experimentSetup(t, tasks, { ...definition, gate_applicability: exempt }, { config });
  writeFileSync(join(partial.root, 'gate-checks.json'), JSON.stringify({ schema_version: 1, checks: { geometry: 'true' } }));
  const stillRefused = await partial.go();
  assert.equal(stillRefused.status, 3, stillRefused.stdout + stillRefused.stderr);
  assert.match(stillRefused.stderr, /no check for a: G-H5; b: G-H5 \(/);
  noRuns(partial);

  // With every applicable gate checked the experiment starts, and its post-run steps are given the same file.
  writeFileSync(join(partial.root, 'gate-checks.json'), JSON.stringify({ schema_version: 1, checks: { geometry: 'true', prototype: 'true' } }));
  const started = await partial.go();
  assert.notEqual(started.status, 3, started.stdout + started.stderr);
  assert.equal(partial.executed(started.stdout)[0], 'E-base-a-control-r1');
  assert.equal(readFileSync(join(partial.root, 'seen.txt'), 'utf8'), join(partial.root, 'gate-checks.json'));

  // A post-run step that asks for the file needs the config to name it.
  const unnamed = await experimentSetup(t, tasks, { applicable_gates: ['G-H1'] }, { config: { post_run: config.post_run } });
  const noFile = await unnamed.go();
  assert.equal(noFile.status, 2, noFile.stdout + noFile.stderr);
  assert.match(noFile.stderr, /post-run step evaluate uses \$\{GATE_CHECKS\} but the runner config names no gate_checks file/);

  // The definition cannot exempt a gate the task's own definition declares applicable.
  const contradiction = await experimentSetup(t, tasks, { ...definition, gate_applicability: { a: { 'G-H5': { applicable: false, justification: 'Contradicts the task definition, which says it applies.' } } } }, { config });
  writeFileSync(join(contradiction.root, 'gate-checks.json'), JSON.stringify({ schema_version: 1, checks: { 'asset-contract': 'true', geometry: 'true' } }));
  const invalid = await contradiction.go();
  assert.equal(invalid.status, 2, invalid.stdout + invalid.stderr);
  assert.match(invalid.stderr, /gate_applicability exempts a from G-H5, which the task's own definition declares applicable/);
  noRuns(contradiction);
});
