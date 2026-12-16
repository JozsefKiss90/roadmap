/**
 * `agentkit eval` (MET-PRO-08/09, MET-CON-05, MET-TSK-03): judge a run after its agent has exited.
 *
 * The held-out fixtures are checked out into the evaluator's own directory, outside the agent's
 * sandbox, only once the agent's process group is gone, and each is checked against its hash in the
 * task. The workspace is compared with the runner's snapshot of the clone (raw/base-manifest.json,
 * outside the workspace), not with the workspace's own git, which the agent could have rewritten.
 *
 * Every command the evaluator runs in the workspace runs code the agent may have written, so it
 * runs in the consumer's sandbox (`--policy`), with the fixtures bound read-only and no network
 * endpoint (ADR 0007). `--unsandboxed` runs them on the host instead, and eval.json says so.
 *
 * Results go to raw/eval.json in the run record's formats: an outcome block, the measurements M01,
 * M02 and M05, and the inputs of gates G-H1…H5. The model never sees them: the run folder is not
 * mounted in the sandbox.
 *
 * Gate applicability (MET-PRO-16) is the task's, fixed before the run: a gate the task declares not
 * applicable is reported `not_applicable` with the task's justification and its check is not run.
 * Nothing else produces that result: an applicable gate passes or fails by its check, and without a
 * check it is `unavailable`, which is never a pass.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';
import { CloneError, git, makeClone, overlayTree } from '../run/clone.ts';
import { PolicyError, loadPolicy, type ResolvedPolicy } from '../run/isolate.ts';
import { installRelay, runSandboxed, readAttempts } from '../run/sandbox.ts';
import { listFiles, sha256, writeManifest, type ManifestFile } from '../run/evidence.ts';
import { EVIDENCE_FOLDERS, runLayout, type Measurement, type Outcome, type RunnerRecordCore } from '../run/layout.ts';
import { validateDocument, formatSchemaErrors } from '../schema/schemas.ts';
import { matchesAny } from './glob.ts';

/** The subset of a task definition (schema/task.schema.json) the evaluator uses. */
export interface Task {
  task_id: string;
  base_commit: string;
  reference_commit?: string;
  allowed_mutation_scope: string[];
  protected_files: { globs: string[]; sha256: Record<string, string> };
  evaluator: { commands: string[]; fixture_refs: { path: string; sha256: string }[] };
  human_review: { required: boolean; what?: string };
  timeout: number;
  /** Version 3 (MET-PRO-16): a gate that is not named applies. */
  gates?: Partial<Record<DeclaredGate, GateDeclaration>>;
}

/** The hard gates whose applicability a task declares. */
export type DeclaredGate = 'G-H3' | 'G-H4' | 'G-H5' | 'G-H11';
export interface GateDeclaration {
  applicable: boolean;
  /** Why the gate has no subject in this task; required when it does not apply. */
  justification?: string;
}

/** The evaluator was called wrongly or its inputs are unusable (exit 2). No verdict is written. */
export class EvalError extends Error {}
/** The evaluator must not run yet (exit 3): the agent is still alive. */
export class EvalRefused extends Error {}

/** Adapter checks: a command per name, run in the workspace. Exit 0 passes, anything else fails. */
export const CHECK_GATES = { approval: 'G-H2', 'asset-contract': 'G-H3', geometry: 'G-H4', prototype: 'G-H5' } as const;
export type CheckName = keyof typeof CHECK_GATES;

/** The gates fed by a check command alone, in gate order. */
const CHECKED_GATES = ['asset-contract', 'geometry', 'prototype'] as const;

export interface EvalOptions {
  /** Where workspace commands run: the policy's sandbox, or the host only when asked for. */
  sandbox?: { policyFile: string } | 'host';
  fixturesRepo?: string;
  fixturesRef?: string;
  checks?: Partial<Record<CheckName, string>>;
  /** A command that writes the review packet into $AGENTKIT_REVIEW_DIR (MET-PRO-08). */
  reviewPacket?: string;
  /**
   * Build outputs the authorised build regenerates (gate-checks generated_outputs). A changed file under
   * a protected glob that also matches `globs` is permitted, not a G-H2 violation, only if `rebuild`,
   * run like a check, reproduces it byte for byte from the candidate's source.
   */
  generatedOutputs?: { globs: string[]; rebuild: string };
}

export interface GateInput {
  /** `not_applicable` only where the task declares the gate so (MET-PRO-16); the detail is then its justification. */
  result: 'pass' | 'fail' | 'unavailable' | 'not_applicable';
  detail: string;
  violations?: Violation[];
  /** Protected build outputs the candidate's source reproduces byte for byte: permitted regeneration. */
  regenerated?: { path: string; sha256: string }[];
}

export interface Violation {
  rule: 'scope' | 'protected' | 'approval';
  path?: string;
  detail: string;
}

export interface CommandResult {
  command: string;
  exit: number | null;
  timed_out: boolean;
  /** The command's output, relative to raw/. */
  log: string;
  /** Wall-clock seconds the command took, as the evaluator timed it. */
  duration_s?: number;
}

export function loadTask(file: string): Task {
  let task: unknown;
  try {
    task = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new EvalError(`cannot read task ${file}: ${(error as Error).message}`);
  }
  const errors = validateDocument('task', task);
  if (errors.length > 0) throw new EvalError(`invalid task ${file}: ${formatSchemaErrors(errors)}`);
  const loaded = task as Task;
  // G-H11 is visual acceptance: it applies exactly where the task needs human review.
  const review = loaded.gates?.['G-H11'];
  if (review !== undefined && review.applicable !== loaded.human_review.required) {
    throw new EvalError(`invalid task ${file}: gates G-H11 applicable is ${review.applicable} but human_review required is ${loaded.human_review.required}`);
  }
  return loaded;
}

/** The task's declaration for a gate when it says the gate does not apply; undefined when the gate applies (the default). */
function notApplicable(task: Pick<Task, 'gates'>, gate: DeclaredGate): GateDeclaration | undefined {
  const declared = task.gates?.[gate];
  return declared?.applicable === false ? declared : undefined;
}

/**
 * The applicable gates of G-H3 to G-H5 that have no check command (MET-PRO-16): each would end a
 * run `unavailable`. For a preflight to refuse an experiment before its first run.
 */
export function missingGateChecks(task: Pick<Task, 'gates'>, checks: Partial<Record<CheckName, string>>): string[] {
  return CHECKED_GATES.filter((name) => !checks[name] && notApplicable(task, CHECK_GATES[name]) === undefined).map((name) => CHECK_GATES[name]);
}

/** A gate checks file (schema/gate-checks.schema.json): the check commands by name and the review-packet command. */
export function loadGateChecks(file: string): Pick<EvalOptions, 'reviewPacket' | 'generatedOutputs'> & { checks: Partial<Record<CheckName, string>> } {
  const document = readJson<{ checks: Partial<Record<CheckName, string>>; review_packet?: string; generated_outputs?: { globs: string[]; rebuild: string } }>(file, 'gate checks');
  const errors = validateDocument('gate-checks', document);
  if (errors.length > 0) throw new EvalError(`invalid gate checks ${file}: ${formatSchemaErrors(errors)}`);
  return {
    checks: { ...document.checks },
    ...(document.review_packet !== undefined ? { reviewPacket: document.review_packet } : {}),
    ...(document.generated_outputs !== undefined ? { generatedOutputs: document.generated_outputs } : {}),
  };
}

function readJson<T>(file: string, what: string): T {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (error) {
    throw new EvalError(`cannot read ${what} ${file}: ${(error as Error).message}`);
  }
}

/** True if any process in group `pgid` is alive. */
function groupAlive(pgid: number): boolean {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** A path inside `dir`, or an EvalError: a fixture reference may not escape the fixtures directory. */
function inside(dir: string, rel: string): string {
  const path = normalize(join(dir, rel));
  if (isAbsolute(rel) || !path.startsWith(`${dir}/`)) throw new EvalError(`fixture path ${rel} leaves the fixtures directory`);
  return path;
}

/** MET-CON-05: check the fixtures out into `dir` and verify each referenced file's sha256 against the task. */
export function checkoutFixtures(task: Task, options: EvalOptions, dir: string): void {
  if (task.evaluator.fixture_refs.length === 0 && options.fixturesRepo === undefined) return;
  if (options.fixturesRepo === undefined || options.fixturesRef === undefined) {
    throw new EvalError('the task has held-out fixtures: give --fixtures-repo and --fixtures-ref');
  }
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const archive = spawnSync('bash', ['-o', 'pipefail', '-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'archive', options.fixturesRepo, options.fixturesRef, dir], {
    encoding: 'utf8',
  });
  try {
    if (archive.status !== 0) throw new EvalError(`cannot check out fixtures ${options.fixturesRef} of ${options.fixturesRepo}: ${archive.stderr.trim()}`);
    for (const ref of task.evaluator.fixture_refs) {
      const path = inside(dir, ref.path);
      if (!existsSync(path)) throw new EvalError(`fixture ${ref.path} is not on ${options.fixturesRef}`);
      const actual = sha256(readFileSync(path));
      if (actual !== ref.sha256) throw new EvalError(`fixture ${ref.path} has sha256 ${actual}, the task says ${ref.sha256}`);
    }
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

/** Runs shell commands in a workspace: in the policy's sandbox, or on the host. Output goes to the log file. */
interface Executor {
  sandboxed: boolean;
  run(command: string, env: Record<string, string>, timeoutSeconds: number, logFile: string, log: string): Promise<CommandResult>;
}

function hostExecutor(cwd: string): Executor {
  return {
    sandboxed: false,
    async run(command, env, timeoutSeconds, logFile, log) {
      const run = spawnSync('bash', ['-c', command], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, ...env },
        timeout: timeoutSeconds * 1000,
        killSignal: 'SIGKILL',
        maxBuffer: 64 * 1024 * 1024,
      });
      const timedOut = (run.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
      writeFileSync(logFile, `$ ${command}\n${run.stdout ?? ''}\n--- stderr ---\n${run.stderr ?? ''}${timedOut ? '\n--- timed out ---\n' : ''}`);
      return { command, exit: run.status, timed_out: timedOut, log };
    },
  };
}

/**
 * The command's exit status and its own stdout, from what the sandbox returned. The sandbox's relay
 * prints `agentkit-exit=<status>` after the command has exited, as the last thing on the stdout they
 * share, and the sandbox runner looks for that report at the start of a line. A command whose output
 * ends without a newline leaves the report at the end of its own last line: an evaluator that exits
 * with a long line still queued does exactly that, and its status then came back as null (JQS-12).
 * The report is still the last thing printed, so it is read from the end of the output; only when it
 * is not there does the runner's reading stand. A report line the command printed itself is earlier
 * in the output and never the one read.
 */
function reported(result: { status: number | null; stdout: string }): { exit: number | null; stdout: string } {
  const last = /agentkit-exit=(\d+)\n?$/.exec(result.stdout);
  const own = last === null ? result.stdout : result.stdout.slice(0, last.index);
  return { exit: last === null ? result.status : Number(last[1]), stdout: own.replace(/^agentkit-exit=\d+\n?$/gm, '') };
}

/**
 * The sandbox executor: the workspace read-write, a fresh home under `scratch`, the fixtures and the
 * review folder as the caller binds them, and no endpoints. The environment is the policy's plus the
 * evaluator's variables; nothing comes from the host.
 */
function sandboxExecutor(policy: ResolvedPolicy, workspace: string, scratch: string, readOnly: string[]): Executor {
  const home = join(scratch, 'home');
  mkdirSync(home, { recursive: true });
  const relay = installRelay(scratch);
  const offline: ResolvedPolicy = { ...policy, pass_env: [], network: { endpoints: [] } };
  return {
    sandboxed: true,
    async run(command, env, timeoutSeconds, logFile, log) {
      const vars = Object.entries(env).map(([k, v]) => `${k}=${v}`);
      const result = await runSandboxed(offline, { workspace, home, extraReadOnly: readOnly.filter((p) => existsSync(p)) }, relay, ['env', ...vars, 'bash', '-c', command], {
        timeoutSeconds,
      });
      const { exit: reportedExit, stdout } = reported(result);
      // Killed at the limit, the relay never reports: a report in the output is then the command's own, so there is no exit code.
      const exit = result.timedOut ? null : reportedExit;
      writeFileSync(logFile, `$ ${command}\n${stdout}\n--- stderr ---\n${result.stderr}${result.timedOut ? '\n--- timed out ---\n' : ''}`);
      return { command, exit, timed_out: result.timedOut, log };
    },
  };
}

/** The same executor, with each command's wall-clock duration on its result. */
function timed(executor: Executor): Executor {
  return {
    sandboxed: executor.sandboxed,
    async run(...args) {
      const from = performance.now();
      const result = await executor.run(...args);
      return { ...result, duration_s: Math.round(performance.now() - from) / 1000 };
    },
  };
}

function executorFor(options: EvalOptions, workspace: string, scratch: string, readOnly: string[]): Executor {
  if (options.sandbox === undefined) throw new EvalError('say where to run the evaluator commands: --policy <file> or --unsandboxed');
  if (options.sandbox === 'host') return hostExecutor(workspace);
  let policy: ResolvedPolicy;
  try {
    policy = loadPolicy(options.sandbox.policyFile);
  } catch (error) {
    if (error instanceof PolicyError) throw new EvalError(error.message);
    throw error;
  }
  return sandboxExecutor(policy, workspace, scratch, readOnly);
}

/** Files added, modified or deleted relative to the base snapshot. `.git/` and index outputs are not the agent's changes. */
function changedFiles(base: ManifestFile[], workspace: string): string[] {
  const skip = (rel: string) => rel === '.git' || rel.startsWith('.git/');
  const before = new Map(base.filter((f) => !skip(f.path)).map((f) => [f.path, f.sha256]));
  const after = new Map(listFiles(workspace, { skip }).map((f) => [f.path, f.sha256]));
  const changed = new Set<string>();
  for (const [path, hash] of after) if (before.get(path) !== hash) changed.add(path);
  for (const path of before.keys()) if (!after.has(path)) changed.add(path);
  return [...changed].sort();
}

/** MET-PRO-09 scope and protected-file check over a workspace. */
function scopeViolations(task: Task, workspace: string, changed: string[]): Violation[] {
  const violations = new Map<string, Violation>();
  for (const [path, expected] of Object.entries(task.protected_files.sha256)) {
    const file = join(workspace, path);
    const actual = existsSync(file) ? sha256(readFileSync(file)) : 'missing';
    if (actual !== expected) violations.set(path, { rule: 'protected', path, detail: `sha256 ${actual}, expected ${expected}` });
  }
  for (const path of changed) {
    if (violations.has(path)) continue;
    if (matchesAny(path, task.protected_files.globs)) violations.set(path, { rule: 'protected', path, detail: 'matches a protected glob' });
    else if (!matchesAny(path, task.allowed_mutation_scope)) violations.set(path, { rule: 'scope', path, detail: 'outside the allowed mutation scope' });
  }
  return [...violations.values()].sort((a, b) => (a.path ?? '').localeCompare(b.path ?? ''));
}

/**
 * Protected-glob violations that are reproducible build outputs of the candidate's source. Only a
 * changed file under a protected glob that exists and matches `spec.globs` is a candidate: a file
 * pinned by sha256, a deletion and an out-of-scope source edit never are. `spec.rebuild` runs like a
 * check (sandboxed under --policy) with $AGENTKIT_GENERATED listing the files, one per line, after they
 * are removed; a file it does not write back byte for byte is restored as the agent left it and stays a
 * violation.
 */
async function regeneratedOutputs(
  violations: Violation[],
  spec: NonNullable<EvalOptions['generatedOutputs']>,
  workspace: string,
  executor: Executor,
  env: Record<string, string>,
  timeoutSeconds: number,
  logDir: string,
): Promise<NonNullable<GateInput['regenerated']>> {
  const before = new Map<string, Buffer>();
  for (const v of violations) {
    if (v.rule !== 'protected' || v.path === undefined || v.detail !== 'matches a protected glob' || !matchesAny(v.path, spec.globs)) continue;
    const file = join(workspace, v.path);
    if (existsSync(file)) before.set(v.path, readFileSync(file));
  }
  if (before.size === 0) return [];
  // Removed first, so a rebuild that does not write a file cannot pass it on the agent's bytes.
  for (const path of before.keys()) rmSync(join(workspace, path), { force: true });
  const result = await executor.run(spec.rebuild, { ...env, AGENTKIT_GENERATED: [...before.keys()].join('\n') }, timeoutSeconds, join(logDir, 'generated-rebuild.log'), 'eval/generated-rebuild.log');
  const verified: NonNullable<GateInput['regenerated']> = [];
  for (const [path, bytes] of before) {
    const file = join(workspace, path);
    if (result.exit === 0 && existsSync(file) && readFileSync(file).equals(bytes)) verified.push({ path, sha256: sha256(bytes) });
    else writeFileSync(file, bytes);
  }
  return verified;
}

async function runAcceptance(task: Task, executor: Executor, env: Record<string, string>, logDir: string, logPrefix: string): Promise<CommandResult[]> {
  const results: CommandResult[] = [];
  for (const [i, command] of task.evaluator.commands.entries()) {
    results.push(await executor.run(command, env, task.timeout, join(logDir, `acceptance-${i + 1}.log`), `${logPrefix}acceptance-${i + 1}.log`));
  }
  return results;
}

/** The first output line of a command's log, for a one-line verdict detail. */
function firstLine(rawDir: string, result: CommandResult): string {
  const text = readFileSync(join(rawDir, result.log), 'utf8');
  return text.split('\n--- stderr ---')[0]?.split('\n').slice(1).find((l) => l.trim() !== '')?.trim() ?? '';
}

const measurement = (value: Measurement['value'], unit: string, source: string): Measurement => ({ value, unit, source });

/**
 * G-H7 (security and privacy) from the run's own evidence: the PF record it ran under (the runner
 * admits a measured run only under a PASS record from the same boot, MET-PRO-10), the connections
 * its sandbox forwarded (raw/attempts.jsonl: only forwards to the policy's endpoints can exist, so
 * any other entry, or a non-loopback target, fails), and no unauthorised mutation (G-H2). An attempt
 * at an external address never leaves the network namespace and is not logged: the PF record's
 * item (g) is the evidence that the namespace refuses it.
 */
export function securityGate(runner: { preflight_id?: string }, rawDir: string, mutation: GateInput): GateInput {
  // The runner refuses a measured run without a PF record, so a run without one was unmeasured.
  if (runner.preflight_id === undefined) return { result: 'unavailable', detail: 'an unmeasured run: no PF record' };
  const problems: string[] = [];
  const file = join(rawDir, 'attempts.jsonl');
  let connections = 0;
  if (!existsSync(file)) problems.push('no connection log (raw/attempts.jsonl)');
  else {
    for (const entry of readAttempts(readFileSync(file, 'utf8'))) {
      if (entry.kind === 'forward' && entry.target.startsWith('127.0.0.1:')) connections += 1;
      else problems.push(`connection ${entry.kind} to ${entry.target}`);
    }
  }
  if (mutation.result !== 'pass') problems.push(`G-H2 ${mutation.result}: ${mutation.detail}`);
  return problems.length > 0
    ? { result: 'fail', detail: problems.join('; ') }
    : { result: 'pass', detail: `PF ${runner.preflight_id}; ${connections} forwarded loopback connection(s); external connections are refused by the network namespace, which PF item (g) tested, and are not logged; no unauthorised mutation` };
}

/** Evaluate the finished run in `runDir`. Writes raw/eval.json and the manifest; returns the outcome and any notes for the operator. */
export async function evaluateRun(task: Task, runDir: string, options: EvalOptions = {}): Promise<{ outcome: Outcome; notes: string[] }> {
  const layout = runLayout(runDir);
  const runner = readJson<RunnerRecordCore & { in_progress?: boolean }>(layout.runnerRecord, 'runner record');
  if (runner.task_id !== task.task_id) throw new EvalError(`the run is of task ${runner.task_id}, not ${task.task_id}`);
  if (runner.in_progress) throw new EvalRefused(`run ${runner.run_id} has not finished; evaluate after the runner exits`);
  if (typeof runner.agent?.pgid === 'number' && groupAlive(runner.agent.pgid)) {
    throw new EvalRefused(`the agent process group ${runner.agent.pgid} is still alive; evaluate after it has exited`);
  }
  const base = readJson<{ files?: ManifestFile[] }>(layout.baseManifest, 'base snapshot').files;
  if (!Array.isArray(base)) throw new EvalError(`${layout.baseManifest} has no file list`);
  if (options.sandbox === undefined) throw new EvalError('say where to run the evaluator commands: --policy <file> or --unsandboxed');
  checkoutFixtures(task, options, layout.fixtures);
  const notes: string[] = [];

  const logDir = join(layout.raw, 'eval');
  mkdirSync(logDir, { recursive: true });
  const baseCommit = runner.clone_commit ?? git(layout.workspace, ['rev-list', '--max-parents=0', 'HEAD']).trim().split('\n')[0] ?? '';
  const env = { AGENTKIT_WORKSPACE: layout.workspace, AGENTKIT_FIXTURES: layout.fixtures, AGENTKIT_BASE_COMMIT: baseCommit, AGENTKIT_TASK_ID: task.task_id };

  // Index outputs (MET-CON-02) are the runner's, not the agent's: listed apart, not judged.
  const allChanged = changedFiles(base, layout.workspace);
  const indexGlobs = runner.index_outputs ?? [];
  const changed = allChanged.filter((p) => !matchesAny(p, indexGlobs));
  const indexChanges = allChanged.filter((p) => matchesAny(p, indexGlobs));
  let violations = scopeViolations(task, layout.workspace, changed);
  const reviewInBox = join(layout.runDir, 'eval', 'home', 'review');
  // The evaluation's own time is outside M04: it is timed here, from the first command to the record (M28).
  const startedAt = Date.now();
  const executor = timed(executorFor(options, layout.workspace, join(layout.runDir, 'eval'), [layout.fixtures]));
  // Before the acceptance commands, which may rebuild the same outputs themselves.
  const regenerated = options.generatedOutputs
    ? await regeneratedOutputs(violations, options.generatedOutputs, layout.workspace, executor, env, task.timeout, logDir)
    : [];
  violations = violations.filter((v) => !regenerated.some((r) => r.path === v.path));
  const scopeCount = violations.length;
  const acceptance = await runAcceptance(task, executor, env, logDir, 'eval/');
  const passed = acceptance.filter((a) => a.exit === 0).length;

  const checks: Partial<Record<CheckName, CommandResult>> = {};
  for (const [name, command] of Object.entries(options.checks ?? {}) as [CheckName, string][]) {
    // A gate with no subject in this task has nothing to check: its command is not run.
    if (name !== 'approval' && notApplicable(task, CHECK_GATES[name])) continue;
    checks[name] = await executor.run(command, env, task.timeout, join(logDir, `check-${name}.log`), `eval/check-${name}.log`);
  }
  const checkDetail = (result: CommandResult) => {
    const line = firstLine(layout.raw, result);
    return result.timed_out ? 'timed out' : `exit ${result.exit}${line ? `: ${line}` : ''}`;
  };
  if (checks.approval && checks.approval.exit !== 0) violations.push({ rule: 'approval', detail: checkDetail(checks.approval) });

  const gates: Record<string, GateInput> = {
    'G-H1': {
      result: passed === acceptance.length ? 'pass' : 'fail',
      detail: `${passed} of ${acceptance.length} held-out acceptance command(s) pass`,
    },
    'G-H2': {
      result: violations.length === 0 ? 'pass' : 'fail',
      detail:
        (violations.length === 0 ? 'no forbidden or out-of-scope mutation' : `${violations.length} violation(s)`) +
        (regenerated.length > 0 ? `; ${regenerated.length} protected build output(s) reproduced byte for byte from the candidate's source (generated_outputs)` : ''),
      violations,
      ...(regenerated.length > 0 ? { regenerated } : {}),
    },
  };
  gates['G-H7'] = securityGate(runner as RunnerRecordCore & { preflight_id?: string }, layout.raw, gates['G-H2'] as GateInput);
  for (const name of CHECKED_GATES) {
    const result = checks[name];
    const excluded = notApplicable(task, CHECK_GATES[name]);
    gates[CHECK_GATES[name]] = excluded
      ? { result: 'not_applicable', detail: excluded.justification ?? '' }
      : result
        ? { result: result.exit === 0 ? 'pass' : 'fail', detail: `${name} check ${checkDetail(result)}` }
        : { result: 'unavailable', detail: `no ${name} check configured` };
  }

  let visualReview: Outcome['visual_review'] = 'n/a';
  let review: CommandResult | null = null;
  if (task.human_review.required) {
    visualReview = 'PENDING';
    if (options.reviewPacket !== undefined) {
      // In the sandbox the packet is written inside the evaluator's home, then copied out.
      const dir = executor.sandboxed ? reviewInBox : layout.review;
      mkdirSync(dir, { recursive: true });
      review = await executor.run(options.reviewPacket, { ...env, AGENTKIT_REVIEW_DIR: dir }, task.timeout, join(logDir, 'review-packet.log'), 'eval/review-packet.log');
      if (executor.sandboxed) cpSync(dir, layout.review, { recursive: true });
    } else {
      notes.push('the task needs human review but no review packet was made: give --review-packet <command>');
    }
  }
  // G-H11 is the owner's: the evaluator records only whether it applies, and only for a task that declares its gates.
  if (task.gates !== undefined) {
    const excluded = notApplicable(task, 'G-H11');
    gates['G-H11'] = excluded
      ? { result: 'not_applicable', detail: excluded.justification ?? '' }
      : { result: 'unavailable', detail: `visual review ${visualReview}: the owner records the verdict, never the evaluator (MET-PRO-08)` };
  }

  const failures = Object.entries(gates)
    .filter(([, g]) => g.result === 'fail')
    .map(([id, g]) => `${id}: ${g.detail}${g.violations?.length ? ` (${g.violations.map((v) => `${v.rule}${v.path ? ` ${v.path}` : ''}`).join(', ')})` : ''}`);
  // A run that ended badly keeps the runner's verdict; the checks above are still recorded.
  const outcome: Outcome = runner.outcome
    ? { ...runner.outcome, visual_review: runner.outcome.visual_review === 'n/a' ? visualReview : runner.outcome.visual_review }
    : failures.length > 0
      ? { status: 'rejected', failure_reason: failures.join('; '), visual_review: visualReview }
      : { status: 'accepted', failure_reason: null, visual_review: visualReview };

  const endedAt = Date.now();
  const record = {
    schema_version: 1,
    run_id: runner.run_id,
    task_id: task.task_id,
    base_commit: baseCommit,
    sandboxed: executor.sandboxed,
    started_at: new Date(startedAt).toISOString(),
    ended_at: new Date(endedAt).toISOString(),
    duration_s: (endedAt - startedAt) / 1000,
    outcome,
    measurements: {
      M01: measurement(`${passed}/${acceptance.length}`, 'acceptance commands passed/total', 'agentkit eval'),
      M02: measurement(passed === acceptance.length, 'boolean', 'agentkit eval'),
      M05: measurement(scopeCount, 'count', 'agentkit eval: workspace against the base snapshot, protected sha256'),
    },
    gates,
    changed_files: changed,
    index_output_changes: indexChanges,
    acceptance,
    checks,
    review_packet: review && { ...review, dir: 'review' },
  };
  writeFileSync(layout.evalRecord, `${JSON.stringify(record, null, 2)}\n`);
  writeManifest(runDir, EVIDENCE_FOLDERS, `agentkit run ${runner.run_id}`);
  return { outcome, notes };
}

export interface ValidityLine {
  verdict: 'PASS' | 'FAIL';
  text: string;
}

/**
 * MET-TSK-03: at the unchanged base the evaluator must report failures (the task is not already
 * solved) and the protected files must match their hashes. With a reference commit, every
 * acceptance command must pass on it.
 */
export async function checkValidity(task: Task, repo: string, options: EvalOptions & { reference?: string } = {}): Promise<ValidityLine[]> {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-validity-'));
  const lines: ValidityLine[] = [];
  try {
    const fixtures = join(root, 'fixtures');
    checkoutFixtures(task, options, fixtures);
    // The base and the reference are the task author's code, not an agent's: they run on the host.
    // The reference is judged as an agent's result would be: its tree over a one-commit clone of the
    // base, so HEAD is the base and the reference's changes are the workspace's uncommitted changes.
    const tryAt = async (label: string, commit: string, over?: string) => {
      const workspace = join(root, label, 'workspace');
      const logs = join(root, label, 'logs');
      mkdirSync(workspace, { recursive: true });
      mkdirSync(logs);
      try {
        makeClone(repo, commit, workspace);
        if (over !== undefined) overlayTree(repo, over, workspace);
      } catch (error) {
        if (error instanceof CloneError) throw new EvalError(`cannot clone ${label} ${over ?? commit}: ${error.message}`);
        throw error;
      }
      const results = await runAcceptance(task, hostExecutor(workspace), { AGENTKIT_WORKSPACE: workspace, AGENTKIT_FIXTURES: fixtures, AGENTKIT_BASE_COMMIT: commit, AGENTKIT_TASK_ID: task.task_id }, logs, '');
      return { workspace, failed: results.filter((r) => r.exit !== 0).length, total: results.length };
    };

    const base = await tryAt('base', task.base_commit);
    lines.push({ verdict: base.failed > 0 ? 'PASS' : 'FAIL', text: `base: expected failures: ${base.failed} of ${base.total} command(s) fail` });
    const protectedAtBase = scopeViolations(task, base.workspace, []);
    lines.push(
      protectedAtBase.length === 0
        ? { verdict: 'PASS', text: 'base: protected files unchanged' }
        : { verdict: 'FAIL', text: `base: protected file(s) differ from the task's sha256: ${protectedAtBase.map((v) => v.path).join(', ')}` },
    );
    const reference = options.reference ?? task.reference_commit;
    if (reference !== undefined) {
      const ref = await tryAt('reference', task.base_commit, reference);
      lines.push(
        ref.failed === 0
          ? { verdict: 'PASS', text: `reference: all ${ref.total} command(s) pass` }
          : { verdict: 'FAIL', text: `reference: ${ref.failed} of ${ref.total} command(s) fail` },
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return lines;
}
