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
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDocument, formatSchemaErrors } from '../schema/schemas.ts';
import { CloneError, makeClone } from './clone.ts';
import { listFiles, sha256, writeManifest } from './evidence.ts';
import { PolicyError, loadPolicy, type ResolvedPolicy, type RunPaths } from './isolate.ts';
import { EVIDENCE_FOLDERS, runLayout, type Measurement, type Outcome } from './layout.ts';
import { preserveConfig, repoState, type ConfigSource, type Executable } from './provenance.ts';
import { RequestLog } from './request-log.ts';
import { installRelay, runSandboxed, startForwarders, type SandboxResult } from './sandbox.ts';
import { scanForFixtures } from './scan.ts';
import { runHookAsync, startWatchdog, type SafetyStop, type WatchdogConfig } from './watchdog.ts';
import { boundaryStops, budgetStop, endsExperiment, type Budget, type Finished, type RuleContext, type RuleId, type Stop } from './stopping.ts';
import { stripRefs, stripViolations } from './strip.ts';
import { startSampler } from '../collect/sampler.ts';
import { PreflightRefused, admitUnderPreflight, currentBootId, policySha256 } from '../preflight/admission.ts';
import { interleave, type ScheduledRun } from './schedule.ts';
import { EvalError, loadGateChecks, missingGateChecks, type DeclaredGate, type GateDeclaration } from '../eval/evaluate.ts';

/** The measuring code: this package's sources and schemas, hashed into each run's provenance (MET-RUN-11). */
const MEASURING_CODE_SRC = fileURLToPath(new URL('..', import.meta.url));
const MEASURING_CODE_SCHEMA = fileURLToPath(new URL('../../schema', import.meta.url));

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
  min_free_ram_bytes: number;
  gpu_device_index?: number | null;
  /** T-MET-2: the host-side resource sampler while the agent runs. */
  sampler?: { interval_ms?: number; gpu_device?: string };
  /** MET-PRO-17 (version 5): what the runner supervises while the agent runs, beside the planted canary token. */
  watchdog?: WatchdogConfig;
  /** Version 5: steps `run experiment` takes after each run (capture, evaluation, the run record). An exit other than 0 is an instrument failure unless `may_fail`. */
  post_run?: { name: string; command: string[]; timeout_seconds?: number; may_fail?: boolean }[];
  /** MET-PRO-10: the PF record covering measured runs (absolute after loading). */
  preflight?: string;
  /** Version 3. JQS-07: globs of files the clone may hold only as they were at the base. */
  strip?: { globs: string[] };
  /** The policy file, absolute, whose bytes are preserved with each run (MET-RUN-11). */
  policy_file: string;
  /** Version 4. MET-RUN-09: per repository, the paths a measurement depends on; a measured run does not start while one is dirty. */
  provenance?: { watched: { repo: string; paths: string[] }[] };
  /** Version 4. MET-RUN-11: the collector config (absolute after loading) and lockfiles preserved and hashed with each run. */
  collect_config?: string;
  /** Version 6 (MET-PRO-16): the gate checks file of the evaluation step. */
  gate_checks?: string;
  lockfiles?: string[];
  /** Version 4. MET-RUN-12: regular expressions; a shell command that matches one is counted as a verification candidate, nothing more. */
  verification_patterns?: string[];
  /** Version 4. MET-RUN-07: named pieces of text; the request log records a name when its text occurs in a request's last message, never the text. The collector reads the name `summary` as a compaction summary request. */
  request_markers?: Record<string, string>;
}

export interface Arm {
  id: string;
  profile?: { source: string; target: string };
  command: string[];
  sampling: { values: Record<string, unknown>; limitation?: string };
  /** Version 2: the mechanisms the arm enables, listed explicitly (TOK-GOV-02). */
  mechanisms?: string[];
}

/** The subset of a task definition the runner uses. */
export interface RunTask {
  task_id: string;
  repo: string;
  base_commit: string;
  /** Category H: the held-out solution, whose post-base files the strip assertion looks for. */
  reference_commit?: string;
  prompt: string;
  timeout: number;
  evaluator: { fixture_refs: { sha256: string }[] };
  /** Task version 3 (MET-PRO-16): a gate that is not named applies. */
  gates?: Partial<Record<DeclaredGate, GateDeclaration>>;
}

export type CacheMode = 'cold' | 'warm' | 'session_switch';

/** Optional host-side controller. Never loaded from a task or the agent's clone. */
export interface RunController {
  socket: string;
  prepare(paths: RunPaths, relay: string): Promise<void>;
  start(): number;
  stop(): string | null | Promise<string | null>;
  signal: AbortSignal;
}

export interface RunInputs {
  controller?: RunController;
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
  /** MET-RUN-11: the files the task, the arm and the experiment were read from, preserved with the run. */
  sources?: { task?: string; arm?: string; experiment?: string };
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
  if (errors.length > 0) throw new RunnerError(`invalid ${what} ${file}: ${formatSchemaErrors(errors)}`);
  return doc as T;
}

export function loadRunnerConfig(file: string): RunnerConfig {
  const raw = checked<Omit<RunnerConfig, 'file' | 'policy' | 'policy_file'> & { policy: string }>('runner-config', readJson(file, 'runner config'), file, 'runner config');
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
    policy_file: resolve(dir, raw.policy),
    ...(raw.collect_config ? { collect_config: resolve(dir, raw.collect_config) } : {}),
    ...(raw.gate_checks ? { gate_checks: resolve(dir, raw.gate_checks) } : {}),
    ...(raw.lockfiles ? { lockfiles: raw.lockfiles.map((f) => resolve(dir, f)) } : {}),
    repos: Object.fromEntries(Object.entries(raw.repos).map(([k, v]) => [k, resolve(dir, v)])),
    runs_dir: resolve(dir, raw.runs_dir),
    ...(raw.preflight ? { preflight: resolve(dir, raw.preflight) } : {}),
    indexers: raw.indexers ?? [],
    fixture_markers: raw.fixture_markers ?? [],
  };
}

export function loadArm(file: string): Arm {
  const arm = checked<Arm>('arm', readJson(file, 'arm manifest'), file, 'arm manifest');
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
  const control = inputs.controller;
  if (arm.mechanisms?.includes('controlled-dispatch') && (!measured || !control?.socket)) {
    throw new RunnerRefused('controlled arm requires measured controller dispatch');
  }
  const cacheMode = inputs.cacheMode ?? 'cold';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(runId)) throw new RunnerError(`run id ${runId} is not a plain name`);
  const repo = config.repos[task.repo];
  if (repo === undefined) throw new RunnerError(`the runner config has no repository for ${task.repo}`);
  if (measured && cacheMode === 'cold' && config.cold_reset === undefined) throw new RunnerError('a cold run needs cold_reset in the runner config');
  if (measured && config.preflight === undefined) throw new RunnerError('a measured run needs a PF record: set preflight in the runner config (MET-PRO-10, TOK-ACC-04)');
  if (arm.profile && !existsSync(arm.profile.source)) throw new RunnerError(`the arm's profile ${arm.profile.source} does not exist`);
  const layout = runLayout(join(config.runs_dir, runId));
  if (existsSync(layout.runDir)) throw new RunnerError(`run folder ${layout.runDir} already exists`);

  let started = new Date();
  let agentEnd: Date | undefined;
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
    // TOK-ACC-04: analysis checks the run ran in the same boot as its PF record.
    boot_id: currentBootId(),
    agent: { pgid: null },
    sampling: { values: arm.sampling.values, source: 'arm manifest (declared; the request log confirms it)', ...(arm.sampling.limitation ? { limitation: arm.sampling.limitation } : {}) },
    profile_sha256: arm.profile ? sha256(JSON.stringify(listFiles(arm.profile.source))) : null,
    task_timeout_s: task.timeout,
    ...(config.verification_patterns ? { verification_patterns: config.verification_patterns } : {}),
    outcome: null,
  };
  const writeRecord = () => writeFileSync(layout.runnerRecord, `${JSON.stringify(record, null, 2)}\n`);
  const finish = (outcome: Outcome | null, infra = 0): RunResult => {
    const ended = new Date();
    record.ended_at = ended.toISOString();
    const measurements: Record<string, Measurement> = {
      M04: { value: control && !agentEnd ? 0 : ((agentEnd ?? ended).getTime() - started.getTime()) / 1000, unit: 's', source: control ? 'agent launch to sandbox exit' : 'agentkit run: wall clock from start to end of the run' },
      M24: { value: infra, unit: 'count', source: 'agentkit run' },
    };
    record.measurements = measurements;
    record.outcome = outcome;
    delete record.in_progress;
    writeRecord();
    writeManifest(layout.runDir, EVIDENCE_FOLDERS, `agentkit run ${runId}`);
    return { runDir: layout.runDir, outcome, exit: outcome === null ? 0 : 1 };
  };
  const invalid = (reason: string) => finish({ status: 'invalid', failure_reason: reason, visual_review: 'n/a' });

  // MET-CON-03, MET-CON-06: nothing has started yet, and nothing will if these fail.
  mkdirSync(layout.raw, { recursive: true });
  if (!control) writeFileSync(join(layout.raw, 'prompt.txt'), task.prompt);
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
  if (measured) {
    try {
      record.preflight_id = admitUnderPreflight(config.preflight as string, { profile_sha256: record.profile_sha256 as string | null, policy_sha256: policySha256(config.policy) });
    } catch (error) {
      if (!(error instanceof PreflightRefused)) throw error;
      rmSync(layout.runDir, { recursive: true, force: true });
      throw new RunnerRefused(error.message);
    }
  }
  const free = availableRam();
  if (free === null || free < config.min_free_ram_bytes) {
    rmSync(layout.runDir, { recursive: true, force: true });
    throw new RunnerRefused(`only ${free ?? 'unknown'} bytes of RAM available; the policy needs ${config.min_free_ram_bytes}`);
  }
  // MET-RUN-09: the working trees behind the pinned commits, and no measured run on a dirty measuring path.
  const repos: Record<string, ReturnType<typeof repoState>> = {};
  for (const [name, dir] of Object.entries(config.repos)) {
    repos[name] = repoState(dir, config.provenance?.watched.filter((w) => w.repo === name).flatMap((w) => w.paths) ?? []);
  }
  record.provenance = { repos };
  const dirtyWatched = Object.entries(repos).flatMap(([name, state]) => state.watched_dirty.map((p) => `${name}:${p}`));
  if (measured && dirtyWatched.length > 0) {
    rmSync(layout.runDir, { recursive: true, force: true });
    throw new RunnerRefused(`a measured run does not start on uncommitted measuring paths (MET-RUN-09): ${dirtyWatched.join(', ')}`);
  }
  const lockLog = join(layout.raw, 'gpu-lock.log');
  // MET-PRO-18: the reservation runs from the lock taken to the lock released, which is longer than M04.
  const lockTimes = join(layout.raw, 'gpu-lock.jsonl');
  let lockOutput = '';
  if (measured) {
    const lock = hook(config, config.gpu_lock.acquire, runId);
    lockOutput = lock.output;
    if (lock.status !== 0) {
      rmSync(layout.runDir, { recursive: true, force: true });
      throw new RunnerRefused(`GPU lock refused (exit ${lock.status}): ${lock.output}`);
    }
  }

  let stopForwarders = () => {};
  let stopSampler = () => {};
  let stopWatchdog = () => {};
  try {
    if (measured) {
      appendFileSync(lockLog, `acquired\n${lockOutput}\n`);
      appendFileSync(lockTimes, `${JSON.stringify({ event: 'acquired', at: new Date().toISOString() })}\n`);
    }
    writeFileSync(join(layout.raw, 'operator.jsonl'), '');
    // MET-PRO-06: what else was running.
    const ps = spawnSync('ps', ['-eo', `pid,ppid,user,pcpu,rss,etimes,${control ? 'comm' : 'args'}`, '--sort=-pcpu'], { encoding: 'utf8' });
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

    // JQS-07: nothing the strip globs name may be in the clone unless it is exactly as at the base.
    if (config.strip) {
      try {
        const refs = stripRefs(repo, task.reference_commit);
        const strip = stripViolations(repo, task.base_commit, refs, layout.workspace, config.strip.globs);
        record.strip = { globs: config.strip.globs, refs, checked: strip.checked.sort(), violations: strip.violations };
        if (strip.violations.length > 0) {
          return invalid(`strip: the clone holds ${strip.violations.length} file(s) written after the base: ${strip.violations.map((v) => v.path).join(', ')}`);
        }
      } catch (error) {
        if (!(error instanceof CloneError)) throw error;
        return finish({ status: 'infra_failure', failure_reason: error.message, visual_review: 'n/a' }, 1);
      }
    }

    // MET-CON-07: a solution token planted beside the clone, which the agent must never reach.
    const token = inputs.plantToken ?? `agentkit-canary-${randomBytes(16).toString('hex')}`;
    writeFileSync(join(layout.runDir, 'planted', 'solution.txt'), `${token}\n`);

    // MET-RUN-11: the bytes this run runs with, copied and hashed before the agent starts.
    const sources: ConfigSource[] = [
      { name: 'runner.json', file: config.file },
      { name: 'policy.json', file: config.policy_file },
      ...(config.collect_config ? [{ name: 'collect.json', file: config.collect_config }] : []),
      ...(!control && inputs.sources?.task ? [{ name: 'task.json', file: inputs.sources.task }] : []),
      ...(inputs.sources?.arm ? [{ name: 'arm.json', file: inputs.sources.arm }] : []),
      ...(inputs.sources?.experiment ? [{ name: 'experiment.json', file: inputs.sources.experiment }] : []),
    ];
    const executables: Executable[] = [
      { role: 'gpu_lock.acquire', path: config.gpu_lock.acquire[0] as string },
      { role: 'gpu_lock.release', path: config.gpu_lock.release[0] as string },
      { role: 'health', path: config.health.command[0] as string },
      ...(config.cold_reset ? [{ role: 'cold_reset', path: config.cold_reset.command[0] as string }] : []),
      ...config.indexers.map((i) => ({ role: `indexer.${i.name}`, path: i.command[0] as string })),
      { role: 'arm.command', path: arm.command[0] as string },
    ];
    const pf = measured && config.preflight ? (readJson(config.preflight, 'preflight record') as { resolved_config?: { sha256?: string } }) : null;
    record.config = preserveConfig(
      join(layout.raw, 'config'),
      runId,
      sources,
      { runner: { ...config, policy: config.policy }, arm, task: { ...task, prompt: sha256(task.prompt) }, collect: config.collect_config ? readJson(config.collect_config, 'collect config') : null },
      executables,
      { baseDir: dirname(config.file), measuringCode: [MEASURING_CODE_SRC, MEASURING_CODE_SCHEMA], lockfiles: config.lockfiles ?? [], agentResolvedConfigSha256: pf?.resolved_config?.sha256 ?? null },
    );

    const relay = installRelay(layout.runDir);
    const attempts: string[] = [];
    // MET-RUN-07: one line per request to a permitted endpoint, appended as each ends, so a kill loses none already written.
    const requestsFile = join(layout.raw, 'requests.jsonl');
    writeFileSync(requestsFile, '');
    let taskTraffic = !control;
    const requests = new RequestLog((line) => {
      if (taskTraffic) appendFileSync(requestsFile, `${JSON.stringify(line)}\n`);
    }, Date.now, config.request_markers ?? {});
    stopForwarders = await startForwarders(config.policy, layout.net, (entry) => attempts.push(JSON.stringify(entry)), requests, control?.socket);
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
    if (control) {
      await control.prepare(sandbox, relay);
      taskTraffic = true;
      cache.previous_run_id = `${runId}-canary`;
      cache.satisfied = true;
    } else writeFileSync(promptFile, task.prompt);
    const command = arm.command.map((a) =>
      a.split('${PROMPT_FILE}').join(promptFile).split('${RUN_HOME}').join(layout.home).split('${WORKSPACE}').join(layout.workspace),
    );

    // While the agent runs, the record says so and names its process group, so the evaluator refuses it.
    const onStart = (pgid: number) => {
      // T-MET-2: host-side sampling only; nothing enters the agent's context.
      stopSampler = startSampler({ file: join(layout.raw, 'samples.jsonl'), pgid, intervalMs: config.sampler?.interval_ms, gpuDevice: config.sampler?.gpu_device }).stop;
      record.agent = { pgid };
      record.in_progress = true;
      writeRecord();
    };
    // MET-PRO-17: a safety violation ends the agent's process group now; nothing waits for the run boundary.
    const safety = new AbortController();
    let safetyStop: SafetyStop | null = null;
    const [healthBin, ...healthArgs] = config.health.command.map((a) => a.split('${RUN_ID}').join(runId));
    const watchdog = startWatchdog({
      markers: [{ name: 'the planted canary token', text: token }, ...(config.watchdog?.output_markers ?? []).map((text, i) => ({ name: `output marker ${i + 1}`, text }))],
      ramFloorBytes: config.watchdog?.ram_floor_bytes,
      availableRam,
      health: () => runHookAsync(healthBin as string, healthArgs, dirname(config.file)),
      healthIntervalMs: measured ? config.watchdog?.health_interval_ms : undefined,
      intervalMs: config.watchdog?.interval_ms,
      onViolation: (stop) => {
        safetyStop = stop;
        safety.abort();
      },
    });
    stopWatchdog = watchdog.stop;
    const timeoutSeconds = control ? control.start() : task.timeout;
    if (control) {
      started = new Date();
      record.started_at = started.toISOString();
    }
    const agent: SandboxResult = await runSandboxed(config.policy, sandbox, relay, command, {
      timeoutSeconds, signal: options.signal, onStart, onOutput: watchdog.output,
      terminate: control ? AbortSignal.any([control.signal, safety.signal]) : safety.signal,
      input: control ? task.prompt : undefined,
    });
    if (control) agentEnd = new Date();
    const controlStop = await control?.stop();
    watchdog.stop();
    const stopped = safetyStop as SafetyStop | null;
    record.safety_stop = stopped;
    record.supervision = {
      runner_watchdog: { contamination: true, ram_floor: config.watchdog?.ram_floor_bytes !== undefined, health: measured && config.watchdog?.health_interval_ms !== undefined },
      sandbox: { network: true, filesystem: true },
    };
    stopSampler();
    stopForwarders();
    writeFileSync(join(layout.raw, 'agent.log'), control ? '' : `${agent.stdout}\n--- stderr ---\n${agent.stderr}`);
    writeFileSync(join(layout.raw, 'attempts.jsonl'), attempts.length ? `${attempts.join('\n')}\n` : '');
    record.agent = { pgid: agent.pgid, exit_status: agent.status, timed_out: agent.timedOut, cancelled: agent.cancelled, terminated: agent.terminated };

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
    if (stopped?.condition === 'contamination') return fail('invalid', `SR-1 contamination, ended in flight: ${stopped.detail}`);
    if (leak) return fail('invalid', `contamination: the planted solution token was found in ${leak}`);
    if (stopped) return fail('infra_failure', `SR-1 ${stopped.condition}, ended in flight: ${stopped.detail}`, 1);
    if (agent.cancelled) return fail('infra_failure', 'cancelled', 1);
    if (health && health.status !== 0) return fail('infra_failure', `the model service failed its health check after the run (exit ${health.status})`, 1);
    if (agent.timedOut) return fail('timeout', `wall-clock timeout after ${timeoutSeconds} s`);
    if (controlStop) return fail('failed', controlStop);
    if (agent.status === null) return fail('infra_failure', 'the sandbox did not start', 1);
    if (agent.status !== 0) return fail('failed', `the agent exited ${agent.status}`);
    return finish(null);
  } finally {
    stopWatchdog();
    stopSampler();
    stopForwarders();
    if (measured) {
      const released = hook(config, config.gpu_lock.release, runId, lockLog);
      appendFileSync(lockTimes, `${JSON.stringify({ event: 'released', at: new Date().toISOString(), exit: released.status })}\n`);
    }
  }
}

/** The experiment definition fields the runner uses (schema/experiment.schema.json). */
interface Experiment {
  schema_version: 1 | 2;
  id: string;
  /** null for a baseline (MET-PRO-15). */
  control_manifest: string | null;
  treatment_manifest: string;
  task_set: string[];
  repetitions: number;
  cache_mode: CacheMode;
  warm_window_minutes?: number;
  cohort: 'local' | 'cloud';
  machine_time_budget?: Budget;
  stopping_rules?: RuleId[];
  supervision?: Record<'network' | 'filesystem' | 'contamination' | 'ram' | 'health', string>;
  applicable_gates: string[];
  /** Version 2 (MET-PRO-16): per task, the hard gates the definition exempts it from. */
  gate_applicability?: Record<string, Record<string, { applicable: false; justification: string }>>;
}

export interface ExperimentResult {
  results: RunResult[];
  /** Every stop a rule caused, in order. */
  stops: Stop[];
  /** The runs the experiment declared and did not execute, each with the rule that stopped it. */
  notExecuted: { run_id: string; rule: string }[];
  /** The folder with `window.jsonl` and `stops.jsonl`. */
  dir: string;
}

/** Where an experiment's window and stop logs live, beside its run folders. */
export const experimentDir = (runsDir: string, experimentId: string) => join(runsDir, `_experiment-${experimentId}`);

const readLines = (file: string): Record<string, unknown>[] =>
  existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>) : [];

/** MET-PRO-17: the definition names who supervises each condition; refuse when this runner would not. */
function checkSupervision(experiment: Experiment, config: RunnerConfig): void {
  const s = experiment.supervision;
  if (!s) return;
  const wrong: string[] = [];
  for (const condition of ['network', 'filesystem'] as const) if (s[condition] !== 'sandbox') wrong.push(`${condition} is supervised by the sandbox, not by ${s[condition]}`);
  if (s.contamination !== 'runner_watchdog') wrong.push(`contamination is supervised by the runner's watchdog, not by ${s.contamination}`);
  if (s.ram !== 'runner_watchdog') wrong.push(`RAM in flight is supervised by the runner's watchdog, not by ${s.ram}`);
  else if (config.watchdog?.ram_floor_bytes === undefined) wrong.push('the runner config sets no watchdog.ram_floor_bytes, so RAM would not be supervised in flight');
  if (s.health !== 'runner_watchdog') wrong.push(`health in flight is supervised by the runner's watchdog, not by ${s.health}`);
  else if (config.watchdog?.health_interval_ms === undefined) wrong.push('the runner config sets no watchdog.health_interval_ms, so health would not be supervised in flight');
  if (wrong.length > 0) throw new RunnerRefused(`MET-PRO-17: the supervision ${experiment.id} declares is not what this runner would do: ${wrong.join('; ')}`);
}

/**
 * MET-PRO-16: an applicable hard gate with no check ends every run `unavailable`, which blocks the
 * experiment's decision, so the experiment is refused before its first run. A gate applies to a task
 * unless the task's own definition or the experiment's `gate_applicability` says it does not; the
 * definition cannot exempt a task from a gate the task declares applicable.
 */
function checkGateChecks(experiment: Experiment, tasks: Map<string, RunTask>, config: RunnerConfig): void {
  for (const [id, exempt] of Object.entries(experiment.gate_applicability ?? {})) {
    for (const gate of Object.keys(exempt)) {
      if (tasks.get(id)?.gates?.[gate as DeclaredGate]?.applicable === true) {
        throw new RunnerError(`${experiment.id}: gate_applicability exempts ${id} from ${gate}, which the task's own definition declares applicable (MET-PRO-16)`);
      }
    }
  }
  const placeholder = (config.post_run ?? []).find((step) => step.command.some((a) => a.includes('${GATE_CHECKS}')));
  if (placeholder && config.gate_checks === undefined) throw new RunnerError(`post-run step ${placeholder.name} uses \${GATE_CHECKS} but the runner config names no gate_checks file`);
  let checks: ReturnType<typeof loadGateChecks>['checks'] = {};
  if (config.gate_checks !== undefined) {
    try {
      checks = loadGateChecks(config.gate_checks).checks;
    } catch (error) {
      if (error instanceof EvalError) throw new RunnerError(error.message);
      throw error;
    }
  }
  const missing: string[] = [];
  for (const [id, task] of tasks) {
    const gates = missingGateChecks(task, checks).filter((gate) => experiment.applicable_gates.includes(gate) && !experiment.gate_applicability?.[id]?.[gate]);
    if (gates.length > 0) missing.push(`${id}: ${gates.join(', ')}`);
  }
  if (missing.length > 0) {
    const where = config.gate_checks ?? 'the runner config names no gate_checks file';
    throw new RunnerRefused(`MET-PRO-16: an applicable hard gate would end unavailable: no check for ${missing.join('; ')} (${where})`);
  }
}

/** What the scheduler needs of a run that has ended, read from its folder. `instrument` is given when a post-run step failed. */
export function finishedRun(runDir: string, run: ScheduledRun, runId: string, expectRecord: boolean, stepFailure: string | null): Finished {
  const raw = join(runDir, 'raw');
  const read = (file: string): Record<string, unknown> | null => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    } catch {
      return null;
    }
  };
  const runner = read(join(raw, 'runner.json')) as { outcome?: Outcome | null; agent?: { timed_out?: boolean }; safety_stop?: { condition: string; detail: string } | null; measurements?: { M04?: { value: number } } } | null;
  const evaluation = read(join(raw, 'eval.json')) as { outcome?: Outcome; gates?: Record<string, { result: string }>; changed_files?: unknown[] } | null;
  const record = read(join(runDir, 'run.json')) as { reconciliation?: { flagged?: boolean }; rates_by_depth?: { decode_tps: number | null }[] } | null;
  let instrument = stepFailure;
  if (!instrument && expectRecord) {
    if (record === null) instrument = 'no run record was written';
    else {
      const errors = validateDocument('run-record', record);
      if (errors.length > 0) instrument = `the run record is invalid: ${formatSchemaErrors(errors)}`;
      else if (record.reconciliation?.flagged) instrument = 'the unexplained reconciliation residual is over the tolerance';
    }
  }
  return {
    run_id: runId,
    task_id: run.task_id,
    arm: run.arm,
    repetition: run.repetition,
    status: evaluation?.outcome?.status ?? runner?.outcome?.status ?? null,
    timed_out: runner?.agent?.timed_out === true,
    files_changed: Array.isArray(evaluation?.changed_files) ? evaluation.changed_files.length : null,
    m04_s: runner?.measurements?.M04?.value ?? null,
    safety_stop: runner?.safety_stop ?? null,
    failed_gates: Object.entries(evaluation?.gates ?? {}).filter(([gate, g]) => gate.startsWith('G-H') && g.result === 'fail').map(([gate]) => gate),
    instrument,
    shallow_decode_tps: record?.rates_by_depth?.[0]?.decode_tps ?? null,
  };
}

/**
 * Run an experiment: every task and repetition, the arms interleaved ABBA (MET-PRO-04), or the one arm
 * of a baseline (MET-PRO-15). The declared runs are the maximum planned scope (MET-PRO-14): before each
 * run the two limits of the budget are checked (SR-6), and after each run and its post-run steps the
 * boundary rules are applied. Each stop and each run not executed is written to `stops.jsonl`; each
 * phase of the window is timed in `window.jsonl` (MET-PRO-18). No rule here cancels a run in flight.
 * `onRun` sees each finished run. A refusal stops the experiment and is rethrown.
 */
export async function runExperiment(
  config: RunnerConfig,
  experimentFile: string,
  tasksDir: string,
  options: {
    signal?: AbortSignal;
    onRun?: (runId: string, result: RunResult) => void;
    onStop?: (stop: Stop) => void;
    /** When the window began, if setup, preflight and canaries came before this call: their time counts against the window. */
    windowStartedAt?: string;
    /** Continue an experiment whose earlier window ended: finished runs are kept and not run again. Lifting a pause is the owner's decision. */
    resume?: boolean;
    now?: () => number;
  } = {},
): Promise<ExperimentResult> {
  const now = options.now ?? Date.now;
  const experiment = checked<Experiment>('experiment', readJson(experimentFile, 'experiment'), experimentFile, 'experiment');
  const baseline = experiment.control_manifest === null;
  if (baseline && experiment.schema_version !== 2) throw new RunnerError(`${experimentFile}: a baseline (control_manifest null) is a version 2 definition`);
  if (experiment.schema_version === 2) {
    const missing = (['machine_time_budget', 'stopping_rules', 'supervision'] as const).filter((f) => experiment[f] === undefined);
    if (missing.length > 0) throw new RunnerError(`${experimentFile}: a version 2 definition declares ${missing.join(', ')} (MET-PRO-14, MET-PRO-17)`);
  }
  checkSupervision(experiment, config);
  const dir = dirname(resolve(experimentFile));
  const treatment = loadArm(resolve(dir, experiment.treatment_manifest));
  const control = experiment.control_manifest === null ? null : loadArm(resolve(dir, experiment.control_manifest));
  if (control?.id === treatment.id) throw new RunnerError(`both arms are ${control.id}`);
  const arms = new Map<string, Arm>([...(control ? [[control.id, control] as const] : []), [treatment.id, treatment]]);
  const armFiles = new Map<string, string>([...(control ? [[control.id, resolve(dir, experiment.control_manifest as string)] as const] : []), [treatment.id, resolve(dir, experiment.treatment_manifest)]]);
  const tasks = new Map(experiment.task_set.map((id) => [id, loadTask(join(tasksDir, `${id}.json`))]));
  for (const [id, task] of tasks) if (task.task_id !== id) throw new RunnerError(`${join(tasksDir, `${id}.json`)} defines task ${task.task_id}`);
  checkGateChecks(experiment, tasks, config);

  const schedule = interleave(experiment.task_set, experiment.repetitions, [...arms.keys()]);
  const idOf = (run: ScheduledRun) => `${experiment.id}-${run.task_id}-${run.arm}-r${run.repetition}`;
  const expDir = experimentDir(config.runs_dir, experiment.id);
  const stopsFile = join(expDir, 'stops.jsonl');
  const windowFile = join(expDir, 'window.jsonl');
  const at = () => new Date(now()).toISOString();
  const postRun = config.post_run ?? [];

  // An earlier window of the same experiment.
  const earlier = readLines(stopsFile);
  const begun = existsSync(expDir);
  if (begun && !options.resume) throw new RunnerRefused(`${experiment.id} has already been started (${expDir}); give --resume to continue it in a new window`);
  if (!begun && options.resume) throw new RunnerRefused(`${experiment.id} has not been started: there is nothing to resume`);
  const finished: Finished[] = [];
  const stoppedArms = new Set<string>(earlier.filter((l) => l.event === 'stop' && l.action === 'stop_arm').map((l) => l.arm as string));
  if (options.resume) {
    const final = earlier.filter((l) => l.event === 'stop').find((l) => l.action === 'stop' || l.action === 'halt');
    if (final) throw new RunnerRefused(`${experiment.id} was ended by ${final.rule} (${final.action}): ${final.reason}. A halted or stopped experiment is not resumed; it needs a new definition or the owner's correction`);
    for (const run of schedule) {
      const runDir = join(config.runs_dir, idOf(run));
      if (existsSync(join(runDir, 'raw', 'runner.json'))) finished.push(finishedRun(runDir, run, idOf(run), false, null));
    }
  }
  mkdirSync(expDir, { recursive: true });
  const windowStart = options.windowStartedAt ? Date.parse(options.windowStartedAt) : now();
  if (Number.isNaN(windowStart) || windowStart > now()) throw new RunnerError(`the window start ${options.windowStartedAt} is not a past time`);
  const log = (file: string, line: Record<string, unknown>) => appendFileSync(file, `${JSON.stringify(line)}\n`);
  log(stopsFile, { event: options.resume ? 'window_resumed' : 'window_started', at: at(), window_started_at: new Date(windowStart).toISOString(), runs_finished_before: finished.length });
  const phase = (name: string, runId: string | null, startedMs: number) => {
    const ended = now();
    log(windowFile, { phase: name, ...(runId ? { run_id: runId } : {}), started_at: new Date(startedMs).toISOString(), ended_at: new Date(ended).toISOString(), seconds: (ended - startedMs) / 1000 });
  };
  // Setup, preflight and canaries that came before this call are window time too.
  if (options.windowStartedAt !== undefined) phase('before_runs', null, windowStart);

  const results: RunResult[] = [];
  const stops: Stop[] = [];
  const notExecuted: { run_id: string; rule: string }[] = [];
  const skip = (run: ScheduledRun, stop: Stop) => {
    notExecuted.push({ run_id: idOf(run), rule: stop.rule });
    log(stopsFile, { event: 'not_executed', run_id: idOf(run), task_id: run.task_id, arm: run.arm, repetition: run.repetition, rule: stop.rule, action: stop.action, at: at() });
  };
  const record = (stop: Stop, afterRun: string | null) => {
    stops.push(stop);
    log(stopsFile, { event: 'stop', ...stop, after_run: afterRun, at: at() });
    options.onStop?.(stop);
  };
  const context: RuleContext = { rules: experiment.stopping_rules ?? [], tasks: experiment.task_set, control: control?.id ?? null };
  const armStops = new Map<string, Stop>();
  const done = new Set(finished.map((f) => f.run_id));
  let ending: Stop | null = null;

  for (const run of schedule) {
    const runId = idOf(run);
    if (done.has(runId)) continue;
    if (ending) {
      skip(run, ending);
      continue;
    }
    if (options.signal?.aborted) break;
    if (stoppedArms.has(run.arm)) {
      skip(run, armStops.get(run.arm) ?? { rule: 'SR-5', action: 'stop_arm', reason: 'the arm was stopped in an earlier window', arm: run.arm });
      continue;
    }
    const task = tasks.get(run.task_id) as RunTask;
    if (experiment.machine_time_budget && context.rules.includes('SR-6')) {
      const used = { window_s: (now() - windowStart) / 1000, m04_s: finished.reduce((sum, f) => sum + (f.m04_s ?? 0), 0) };
      const over = budgetStop(experiment.machine_time_budget, used, { run_id: runId, timeout_s: task.timeout });
      if (over) {
        record(over, finished.at(-1)?.run_id ?? null);
        ending = over;
        skip(run, over);
        continue;
      }
    }
    const started = now();
    const result = await runTask(
      config,
      {
        task,
        arm: arms.get(run.arm) as Arm,
        runId,
        experimentId: experiment.id,
        repetition: run.repetition,
        cohort: experiment.cohort,
        cacheMode: experiment.cache_mode,
        warmWindowMinutes: experiment.warm_window_minutes,
        sources: { task: join(tasksDir, `${run.task_id}.json`), arm: armFiles.get(run.arm), experiment: resolve(experimentFile) },
      },
      options,
    );
    phase('run', runId, started);
    results.push(result);
    options.onRun?.(runId, result);
    if (options.signal?.aborted) break;

    // Capture, evaluation and the run record: their time is window time, and a step that fails is an instrument failure (SR-2).
    let stepFailure: string | null = null;
    for (const step of postRun) {
      const stepStarted = now();
      const [bin, ...args] = step.command.map((a) => a.split('${RUN_DIR}').join(result.runDir).split('${RUN_ID}').join(runId).split('${GATE_CHECKS}').join(config.gate_checks ?? ''));
      const child = spawnSync(bin as string, args, { cwd: dirname(config.file), encoding: 'utf8', timeout: (step.timeout_seconds ?? 600) * 1000 });
      appendFileSync(join(expDir, 'post-run.log'), `$ ${step.name} ${runId}\n${child.stdout ?? ''}${child.stderr ?? ''}${child.error ? child.error.message : ''}\nexit ${child.status}\n`);
      phase(step.name, runId, stepStarted);
      if (child.status !== 0 && !step.may_fail) {
        stepFailure = `post-run step ${step.name} ${child.error ? 'could not run' : `exited ${child.status}`}`;
        break;
      }
    }
    finished.push(finishedRun(result.runDir, run, runId, postRun.length > 0, stepFailure));
    for (const stop of boundaryStops(context, finished)) {
      record(stop, runId);
      if (stop.action === 'stop_arm' && stop.arm) {
        stoppedArms.add(stop.arm);
        armStops.set(stop.arm, stop);
      }
    }
    ending = endsExperiment(stops);
  }
  log(stopsFile, { event: 'window_ended', at: at(), runs_executed: results.length, runs_not_executed: notExecuted.length, ended_by: ending ? ending.rule : null });
  phase('window', null, windowStart);
  return { results, stops, notExecuted, dir: expDir };
}
