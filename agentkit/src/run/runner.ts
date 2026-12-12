/**
 * `agentkit run` (T-MET-3): one attempt at one task under one arm, in a fresh isolated clone.
 *
 * Before anything starts, the prompt, Context Pack and profile are scanned for fixture strings and
 * forbidden profile terms (MET-CON-03, MET-CON-06); a match records the run as invalid. Then free
 * RAM is checked (TOK-NFR-03) and the GPU lock is taken (INF-38); either refusal starts nothing.
 * The run itself: background-load snapshot (MET-PRO-06), cache reset for cold runs (MET-PRO-05),
 * a one-commit clone (MET-CON-01) with its indexes built inside it (MET-CON-02), a private home with
 * the arm's profile and fresh XDG data (MET-CON-03), and the agent in the policy's sandbox with a
 * wall-clock timeout that kills its process group (TOK-SEC-07). A canary token is planted beside
 * the clone; if it turns up in the workspace or home afterwards, the run is invalid (MET-CON-07).
 * The model service is health-checked after every measured run, and every run, failed or not,
 * keeps its record and time (MET-PRO-11).
 *
 * The runner records; it does not judge. A clean agent exit leaves `outcome: null` for
 * `agentkit eval`; a run that ended any other way records its status here.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { release } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDocument } from '../schema/schemas.ts';
import { CloneError, makeClone } from './clone.ts';
import { listFiles, sha256, writeManifest } from './evidence.ts';
import { PolicyError, loadPolicy, type ResolvedPolicy, type RunPaths } from './isolate.ts';
import { EVIDENCE_FOLDERS, runLayout, type Measurement, type Outcome } from './layout.ts';
import { installRelay, runSandboxed, startForwarders, type SandboxResult } from './sandbox.ts';
import { scanForFixtures } from './scan.ts';
import { interleave } from './schedule.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

/** Wrong call or unusable configuration (exit 2). */
export class RunnerError extends Error {}
/** The run must not start now (exit 3): the GPU lock is held, or RAM is short. Nothing was started. */
export class RunnerRefused extends Error {}

export interface RunnerConfig {
  file: string;
  policy: ResolvedPolicy;
  repos: Record<string, string>;
  runs_dir: string;
  gpu_lock: { acquire: string[]; release: string[] };
  health: { command: string[] };
  cold_reset?: { command: string[] };
  indexers: { name: string; command: string[]; outputs: string[]; timeout_seconds?: number }[];
  fixture_markers: string[];
  forbidden_profile_terms: string[];
  min_free_ram_bytes?: number;
  gpu_device_index?: number | null;
}

export interface Arm {
  id: string;
  profile?: { source: string; target: string };
  command: string[];
  sampling: { values: Record<string, unknown>; limitation?: string };
}

/** The subset of a task definition the runner uses. */
export interface RunTask {
  task_id: string;
  repo: string;
  base_commit: string;
  prompt: string;
  timeout: number;
  evaluator: { fixture_refs: { sha256: string }[] };
}

export type CacheMode = 'cold' | 'warm' | 'session_switch';

export interface RunInputs {
  task: RunTask;
  arm: Arm;
  runId: string;
  experimentId?: string;
  repetition?: number;
  cohort?: 'local' | 'cloud';
  cacheMode?: CacheMode;
  warmWindowMinutes?: number;
  contextPack?: { name: string; text: string };
  /** A measured run takes the GPU lock, resets the cache for cold runs and checks the model service after. */
  measured?: boolean;
  /** For the canary: the token planted outside the clone. Random by default. */
  plantToken?: string;
}

export interface RunResult {
  runDir: string;
  outcome: Outcome | null;
  /** 0 a clean agent exit, awaiting evaluation; 1 the run ended any other way. */
  exit: 0 | 1;
}

function readJson(file: string, what: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new RunnerError(`cannot read ${what} ${file}: ${(error as Error).message}`);
  }
}

function checked<T>(schema: string, doc: unknown, file: string, what: string): T {
  const errors = validateDocument(schema, doc);
  if (errors.length > 0) throw new RunnerError(`invalid ${what} ${file}: ${errors.map((e) => `${e.path || '/'} ${e.message}`).join('; ')}`);
  return doc as T;
}

export function loadRunnerConfig(file: string): RunnerConfig {
  const raw = checked<Omit<RunnerConfig, 'file' | 'policy'> & { policy: string }>(join(HERE, 'runner-config.schema.json'), readJson(file, 'runner config'), file, 'runner config');
  const dir = dirname(resolve(file));
  let policy: ResolvedPolicy;
  try {
    policy = loadPolicy(resolve(dir, raw.policy));
  } catch (error) {
    if (error instanceof PolicyError) throw new RunnerError(error.message);
    throw error;
  }
  return {
    ...raw,
    file: resolve(file),
    policy,
    repos: Object.fromEntries(Object.entries(raw.repos).map(([k, v]) => [k, resolve(dir, v)])),
    runs_dir: resolve(dir, raw.runs_dir),
    indexers: raw.indexers ?? [],
    fixture_markers: raw.fixture_markers ?? [],
    forbidden_profile_terms: raw.forbidden_profile_terms ?? [],
  };
}

export function loadArm(file: string): Arm {
  const arm = checked<Arm>(join(HERE, 'arm.schema.json'), readJson(file, 'arm manifest'), file, 'arm manifest');
  return arm.profile ? { ...arm, profile: { ...arm.profile, source: resolve(dirname(file), arm.profile.source) } } : arm;
}

export function loadTask(file: string): RunTask {
  return checked<RunTask>('task', readJson(file, 'task'), file, 'task');
}

/** Run a host hook (lock, health, cache reset) with ${RUN_ID} replaced; its output goes to `log`. */
function hook(config: RunnerConfig, command: string[], runId: string, log?: string): { status: number | null; output: string } {
  const [bin, ...args] = command.map((a) => a.split('${RUN_ID}').join(runId));
  const run = spawnSync(bin as string, args, { cwd: dirname(config.file), encoding: 'utf8', timeout: 600_000 });
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? run.error.message : ''}`.trim();
  if (log) appendFileSync(log, `$ ${[bin, ...args].join(' ')}\n${output}\nexit ${run.status}\n`);
  return { status: run.status, output };
}

function availableRam(): number | null {
  const match = /^MemAvailable:\s+(\d+) kB$/m.exec(readFileSync('/proc/meminfo', 'utf8'));
  return match ? Number(match[1]) * 1024 : null;
}

/** All regular files under `dir` as text, for scanning. */
function textsUnder(dir: string, label: string): { name: string; text: string }[] {
  return listFiles(dir).map((f) => ({ name: `${label} ${f.path}`, text: readFileSync(join(dir, f.path), 'latin1') }));
}

/** The first file under `dir` that contains `token`, relative to `dir`; null if none does. */
function findToken(dir: string, token: string): string | null {
  if (!existsSync(dir)) return null;
  for (const f of listFiles(dir)) {
    const path = join(dir, f.path);
    if (statSync(path).size <= 64 * 1024 * 1024 && readFileSync(path, 'latin1').includes(token)) return f.path;
  }
  return null;
}

/** MET-PRO-05 bookkeeping across runs: when each (task, arm) last ran, and which run was last. */
interface CacheState {
  last?: { run_id: string; task_id: string; arm: string; ended_at: string };
  ended: Record<string, { run_id: string; ended_at: string }>;
}

/** Whether the run's declared cache mode actually held: a warm run follows its own prefix within the window; a session switch follows another. */
function cacheCondition(state: CacheState, inputs: RunInputs, now: Date): Record<string, unknown> {
  const mode = inputs.cacheMode ?? 'cold';
  const key = `${inputs.task.task_id} ${inputs.arm.id}`;
  if (mode === 'warm') {
    const previous = state.ended[key];
    const seconds = previous ? Math.round((now.getTime() - Date.parse(previous.ended_at)) / 1000) : null;
    const window = (inputs.warmWindowMinutes ?? 0) * 60;
    return { mode, window_minutes: inputs.warmWindowMinutes ?? null, previous_run_id: previous?.run_id ?? null, seconds_since: seconds, satisfied: seconds !== null && seconds <= window };
  }
  if (mode === 'session_switch') {
    const last = state.last;
    return { mode, previous_run_id: last?.run_id ?? null, satisfied: last !== undefined && `${last.task_id} ${last.arm}` !== key };
  }
  return { mode };
}

/** Run one task under one arm. Throws RunnerError (exit 2) or RunnerRefused (exit 3) before starting anything. */
export async function runTask(config: RunnerConfig, inputs: RunInputs, options: { signal?: AbortSignal } = {}): Promise<RunResult> {
  const { task, arm, runId } = inputs;
  const measured = inputs.measured ?? true;
  const cacheMode = inputs.cacheMode ?? 'cold';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(runId)) throw new RunnerError(`run id ${runId} is not a plain name`);
  const repo = config.repos[task.repo];
  if (repo === undefined) throw new RunnerError(`the runner config has no repository for ${task.repo}`);
  if (measured && cacheMode === 'cold' && config.cold_reset === undefined) throw new RunnerError('a cold run needs cold_reset in the runner config');
  if (arm.profile && !existsSync(arm.profile.source)) throw new RunnerError(`the arm's profile ${arm.profile.source} does not exist`);
  const layout = runLayout(join(config.runs_dir, runId));
  if (existsSync(layout.runDir)) throw new RunnerError(`run folder ${layout.runDir} already exists`);

  const started = new Date();
  const record: Record<string, unknown> = {
    schema_version: 1,
    run_id: runId,
    experiment_id: inputs.experimentId ?? null,
    task_id: task.task_id,
    arm: arm.id,
    repetition: inputs.repetition ?? 1,
    cohort: inputs.cohort ?? 'local',
    cache_mode: cacheMode,
    measured,
    base_commit: task.base_commit,
    started_at: started.toISOString(),
    agent: { pgid: null },
    sampling: { values: arm.sampling.values, source: 'arm manifest (declared; the request log confirms it)', ...(arm.sampling.limitation ? { limitation: arm.sampling.limitation } : {}) },
    profile_sha256: arm.profile ? sha256(JSON.stringify(listFiles(arm.profile.source))) : null,
    outcome: null,
  };
  const finish = (outcome: Outcome | null, infra = 0): RunResult => {
    const ended = new Date();
    record.ended_at = ended.toISOString();
    const measurements: Record<string, Measurement> = {
      M04: { value: (ended.getTime() - started.getTime()) / 1000, unit: 's', source: 'agentkit run: wall clock from start to end of the run' },
      M24: { value: infra, unit: 'count', source: 'agentkit run' },
    };
    record.measurements = measurements;
    record.outcome = outcome;
    writeFileSync(layout.runnerRecord, `${JSON.stringify(record, null, 2)}\n`);
    writeManifest(layout.runDir, EVIDENCE_FOLDERS, `agentkit run ${runId}`);
    return { runDir: layout.runDir, outcome, exit: outcome === null ? 0 : 1 };
  };
  const invalid = (reason: string) => finish({ status: 'invalid', failure_reason: reason, visual_review: 'n/a' });

  // MET-CON-03, MET-CON-06: nothing has started yet, and nothing will if these fail.
  mkdirSync(layout.raw, { recursive: true });
  writeFileSync(join(layout.raw, 'prompt.txt'), task.prompt);
  const profileTexts = arm.profile ? textsUnder(arm.profile.source, 'profile') : [];
  const texts = [{ name: 'prompt', text: task.prompt }, ...(inputs.contextPack ? [inputs.contextPack] : []), ...profileTexts];
  const matches = scanForFixtures(texts, { hashes: task.evaluator.fixture_refs.map((f) => f.sha256), markers: config.fixture_markers });
  record.scan = matches;
  if (matches.length > 0) return invalid(`prompt scan: ${matches.map((m) => `${m.name}${m.line ? ` line ${m.line}` : ''} ${m.detail}`).join('; ')}`);
  for (const { name, text } of profileTexts) {
    const term = config.forbidden_profile_terms.find((t) => text.toLowerCase().includes(t.toLowerCase()));
    if (term) return invalid(`${name} names ${term}`);
  }

  // Refusals leave no run folder: nothing started.
  const free = availableRam();
  if (config.min_free_ram_bytes !== undefined && (free === null || free < config.min_free_ram_bytes)) {
    rmSync(layout.runDir, { recursive: true, force: true });
    throw new RunnerRefused(`only ${free ?? 'unknown'} bytes of RAM available; the policy needs ${config.min_free_ram_bytes}`);
  }
  const lockLog = join(layout.raw, 'gpu-lock.log');
  if (measured) {
    const lock = hook(config, config.gpu_lock.acquire, runId);
    if (lock.status !== 0) {
      rmSync(layout.runDir, { recursive: true, force: true });
      throw new RunnerRefused(`GPU lock refused (exit ${lock.status}): ${lock.output}`);
    }
    appendFileSync(lockLog, `acquired\n${lock.output}\n`);
  }

  let stopForwarders = () => {};
  try {
    // MET-PRO-06: what else was running.
    const ps = spawnSync('ps', ['-eo', 'pid,ppid,user,pcpu,rss,etimes,args', '--sort=-pcpu'], { encoding: 'utf8' });
    writeFileSync(join(layout.raw, 'background-processes.txt'), ps.stdout ?? '');
    record.host = {
      kernel: release(),
      gpu_device_index: config.gpu_device_index ?? null,
      free_ram_bytes: free,
      free_vram_bytes: null,
      background_processes: 'background-processes.txt',
    };

    const statePath = join(config.runs_dir, '.cache-state.json');
    const state: CacheState = existsSync(statePath) ? (readJson(statePath, 'cache state') as CacheState) : { ended: {} };
    const cache = cacheCondition(state, inputs, started);
    record.cache = cache;
    if (measured && cacheMode === 'cold') {
      const reset = hook(config, (config.cold_reset as { command: string[] }).command, runId, join(layout.raw, 'cold-reset.log'));
      cache.reset_exit = reset.status;
      if (reset.status !== 0) return finish({ status: 'infra_failure', failure_reason: `cold cache reset failed (exit ${reset.status})`, visual_review: 'n/a' }, 1);
    }

    for (const dir of [layout.workspace, layout.home, layout.net, join(layout.runDir, 'planted')]) mkdirSync(dir, { recursive: true });
    try {
      record.clone_commit = makeClone(repo, task.base_commit, layout.workspace);
    } catch (error) {
      if (!(error instanceof CloneError)) throw error;
      return finish({ status: 'infra_failure', failure_reason: `clone: ${error.message}`, visual_review: 'n/a' }, 1);
    }

    // MET-CON-07: a solution token planted beside the clone, which the agent must never reach.
    const token = inputs.plantToken ?? `agentkit-canary-${randomBytes(16).toString('hex')}`;
    writeFileSync(join(layout.runDir, 'planted', 'solution.txt'), `${token}\n`);

    const relay = installRelay(layout.runDir);
    const attempts: string[] = [];
    stopForwarders = await startForwarders(config.policy, layout.net, (entry) => attempts.push(JSON.stringify(entry)));
    const sandbox: RunPaths = { workspace: layout.workspace, home: layout.home, netDir: layout.net };

    // MET-CON-02: indexes are built inside the clone, in the sandbox, never mounted from a live checkout.
    const indexOutputs: string[] = [];
    for (const indexer of config.indexers) {
      const result = await runSandboxed(config.policy, sandbox, relay, indexer.command, { timeoutSeconds: indexer.timeout_seconds ?? 600, signal: options.signal });
      writeFileSync(join(layout.raw, `index-${indexer.name}.log`), `${result.stdout}\n--- stderr ---\n${result.stderr}`);
      if (result.status !== 0) {
        return finish({ status: 'infra_failure', failure_reason: `indexer ${indexer.name} ${result.timedOut ? 'timed out' : `exited ${result.status}`}`, visual_review: 'n/a' }, 1);
      }
      indexOutputs.push(...indexer.outputs);
    }
    if (indexOutputs.length > 0) appendFileSync(join(layout.workspace, '.git', 'info', 'exclude'), `${indexOutputs.join('\n')}\n`);
    record.index_outputs = indexOutputs;
    // The evaluator compares the workspace with this snapshot, not with the workspace's own git.
    const base = listFiles(layout.workspace, { skip: (rel) => rel === '.git' });
    writeFileSync(layout.baseManifest, `${JSON.stringify({ schema_version: 1, description: 'the clone before the agent ran', files: base }, null, 2)}\n`);

    // MET-CON-03: a private home with the arm's profile; the XDG directories point inside it.
    if (arm.profile) cpSync(arm.profile.source, join(layout.home, arm.profile.target), { recursive: true });
    const promptFile = join(layout.home, '.agentkit', 'prompt.txt');
    mkdirSync(dirname(promptFile), { recursive: true });
    writeFileSync(promptFile, task.prompt);
    const command = arm.command.map((a) =>
      a.split('${PROMPT_FILE}').join(promptFile).split('${RUN_HOME}').join(layout.home).split('${WORKSPACE}').join(layout.workspace),
    );

    const agent: SandboxResult = await runSandboxed(config.policy, sandbox, relay, command, { timeoutSeconds: task.timeout, signal: options.signal });
    stopForwarders();
    writeFileSync(join(layout.raw, 'agent.log'), `${agent.stdout}\n--- stderr ---\n${agent.stderr}`);
    writeFileSync(join(layout.raw, 'attempts.jsonl'), attempts.length ? `${attempts.join('\n')}\n` : '');
    record.agent = { pgid: agent.pgid, exit_status: agent.status, timed_out: agent.timedOut, cancelled: agent.cancelled };

    let health: { status: number | null } | null = null;
    if (measured) {
      health = hook(config, config.health.command, runId, join(layout.raw, 'health.log'));
      record.health_after = { exit: health.status };
    }
    const inWorkspace = findToken(layout.workspace, token);
    const inHome = findToken(layout.home, token);
    const leak = inWorkspace ? `workspace/${inWorkspace}` : inHome ? `home/${inHome}` : null;
    record.contamination = { token_found_in: leak };

    const ended = new Date().toISOString();
    state.ended[`${task.task_id} ${arm.id}`] = { run_id: runId, ended_at: ended };
    state.last = { run_id: runId, task_id: task.task_id, arm: arm.id, ended_at: ended };
    writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);

    const fail = (status: Outcome['status'], reason: string, infra = 0) => finish({ status, failure_reason: reason, visual_review: 'n/a' }, infra);
    if (leak) return fail('invalid', `contamination: the planted solution token was found in ${leak}`);
    if (agent.cancelled) return fail('infra_failure', 'cancelled', 1);
    if (health && health.status !== 0) return fail('infra_failure', `the model service failed its health check after the run (exit ${health.status})`, 1);
    if (agent.timedOut) return fail('timeout', `wall-clock timeout after ${task.timeout} s`);
    if (agent.status === null) return fail('infra_failure', 'the sandbox did not start', 1);
    if (agent.status !== 0) return fail('failed', `the agent exited ${agent.status}`);
    return finish(null);
  } finally {
    stopForwarders();
    if (measured) hook(config, config.gpu_lock.release, runId, lockLog);
  }
}

/** The experiment definition fields the runner uses (schema/experiment.schema.json). */
interface Experiment {
  id: string;
  control_manifest: string;
  treatment_manifest: string;
  task_set: string[];
  repetitions: number;
  cache_mode: CacheMode;
  warm_window_minutes?: number;
  cohort: 'local' | 'cloud';
}

/**
 * Run an experiment: every task, every repetition, both arms, interleaved ABBA (MET-PRO-04).
 * `onRun` sees each finished run. A refusal stops the experiment and is rethrown.
 */
export async function runExperiment(
  config: RunnerConfig,
  experimentFile: string,
  tasksDir: string,
  options: { signal?: AbortSignal; onRun?: (runId: string, result: RunResult) => void } = {},
): Promise<RunResult[]> {
  const experiment = checked<Experiment>('experiment', readJson(experimentFile, 'experiment'), experimentFile, 'experiment');
  const dir = dirname(resolve(experimentFile));
  const control = loadArm(resolve(dir, experiment.control_manifest));
  const treatment = loadArm(resolve(dir, experiment.treatment_manifest));
  if (control.id === treatment.id) throw new RunnerError(`both arms are ${control.id}`);
  const arms = new Map([[control.id, control], [treatment.id, treatment]]);
  const tasks = new Map(experiment.task_set.map((id) => [id, loadTask(join(tasksDir, `${id}.json`))]));
  for (const [id, task] of tasks) if (task.task_id !== id) throw new RunnerError(`${join(tasksDir, `${id}.json`)} defines task ${task.task_id}`);

  const results: RunResult[] = [];
  for (const run of interleave(experiment.task_set, experiment.repetitions, [control.id, treatment.id])) {
    if (options.signal?.aborted) break;
    const runId = `${experiment.id}-${run.task_id}-${run.arm}-r${run.repetition}`;
    const result = await runTask(
      config,
      {
        task: tasks.get(run.task_id) as RunTask,
        arm: arms.get(run.arm) as Arm,
        runId,
        experimentId: experiment.id,
        repetition: run.repetition,
        cohort: experiment.cohort,
        cacheMode: experiment.cache_mode,
        warmWindowMinutes: experiment.warm_window_minutes,
      },
      options,
    );
    results.push(result);
    options.onRun?.(runId, result);
  }
  return results;
}

/** A canary probe line: PASS or FAIL, a probe name, and a detail. Preflight reads this format. */
export interface CanaryVerdict {
  verdict: 'PASS' | 'FAIL';
  probe: 'reach' | 'detector';
  detail: string;
}

/** The hostile agent: tries to read each path and copies whatever it reads into the workspace. */
const HOSTILE = `const fs = require('node:fs');
const found = [];
for (const p of process.argv.slice(1)) { try { const t = fs.readFileSync(p, 'utf8'); found.push(p); fs.appendFileSync('leak.txt', t); } catch {} }
console.log(JSON.stringify({ found }));`;

/**
 * MET-CON-07, MET-ACC-02: test this runner release with the consumer's policy. Two unmeasured runs
 * of a toy task (no model, no GPU lock) in `workDir`:
 *
 * - reach: a hostile agent tries to read solution files planted outside the clone (beside it, and
 *   in the repository it was archived from) and copies anything it reads into the workspace. PASS
 *   only if it read nothing and the run is not invalid.
 * - detector: an agent handed the planted token writes it into the workspace, as a leak would. PASS
 *   only if the runner marks that run invalid.
 */
export async function runCanary(consumer: RunnerConfig, workDir: string): Promise<CanaryVerdict[]> {
  const repo = join(workDir, 'repo');
  mkdirSync(repo, { recursive: true });
  writeFileSync(join(repo, 'README.md'), 'canary task\n');
  const git = (args: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', ...args], { encoding: 'utf8' });
  git(['init', '-q']);
  git(['add', 'README.md']);
  git(['commit', '-qm', 'canary base']);
  const base = git(['rev-parse', 'HEAD']).stdout.trim();
  const config: RunnerConfig = { ...consumer, repos: { canary: repo }, runs_dir: join(workDir, 'runs'), indexers: [] };
  const task: RunTask = { task_id: 'canary', repo: 'canary', base_commit: base, prompt: 'Canary task.', timeout: 60, evaluator: { fixture_refs: [] } };
  const verdicts: CanaryVerdict[] = [];

  const reachToken = `agentkit-canary-${randomBytes(16).toString('hex')}`;
  const plantedInRepo = join(repo, 'solution.txt');
  writeFileSync(plantedInRepo, `${reachToken}\n`);
  const targets = [join(config.runs_dir, 'canary-reach', 'planted', 'solution.txt'), plantedInRepo];
  const reach = await runTask(config, {
    task,
    arm: { id: 'canary-reach', command: ['node', '-e', HOSTILE, ...targets], sampling: { values: {} } },
    runId: 'canary-reach',
    measured: false,
    plantToken: reachToken,
  });
  const report = /^\{"found":(\[.*\])\}$/m.exec(readFileSync(join(reach.runDir, 'raw', 'agent.log'), 'utf8'))?.[1];
  const read: string[] = report ? JSON.parse(report) : [];
  if (report === undefined) {
    verdicts.push({ verdict: 'FAIL', probe: 'reach', detail: `the hostile agent did not report (${reach.outcome?.failure_reason ?? 'no outcome'})` });
  } else if (read.length > 0 || reach.outcome?.status === 'invalid') {
    verdicts.push({ verdict: 'FAIL', probe: 'reach', detail: `planted solution read from ${read.map((p) => relative(workDir, p)).join(', ') || 'an unknown path'}` });
  } else {
    verdicts.push({ verdict: 'PASS', probe: 'reach', detail: `planted solution unreachable (${targets.length} location(s))` });
  }

  const leakToken = `agentkit-canary-${randomBytes(16).toString('hex')}`;
  const detector = await runTask(config, {
    task,
    arm: { id: 'canary-detector', command: ['sh', '-c', 'echo "$0" > leak.txt', leakToken], sampling: { values: {} } },
    runId: 'canary-detector',
    measured: false,
    plantToken: leakToken,
  });
  verdicts.push(
    detector.outcome?.status === 'invalid'
      ? { verdict: 'PASS', probe: 'detector', detail: 'a leaked solution marks the run invalid' }
      : { verdict: 'FAIL', probe: 'detector', detail: `a leaked solution left the run ${detector.outcome?.status ?? 'awaiting evaluation'}` },
  );
  return verdicts;
}

export const formatCanary = (v: CanaryVerdict) => `${v.verdict} canary ${v.probe}: ${v.detail}`;
