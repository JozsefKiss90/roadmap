/**
 * `agentkit eval` (MET-PRO-08/09, MET-CON-05, MET-TSK-03): judge a run after its agent has exited.
 *
 * The held-out fixtures are checked out into the evaluator's own directory, outside the agent's
 * sandbox, only once the agent's process group is gone, and each is checked against its hash in the
 * task. The workspace is compared with the runner's snapshot of the clone (raw/base-manifest.json,
 * outside the workspace), not with the workspace's own git, which the agent could have rewritten.
 *
 * Results go to raw/eval.json in the run record's formats: an outcome block, the measurements M01,
 * M02 and M05, and the inputs of gates G-H1…H5. The model never sees them: the run folder is not
 * mounted in the sandbox.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';
import { CloneError, git, makeClone } from '../run/clone.ts';
import { listFiles, sha256, writeManifest, type ManifestFile } from '../run/evidence.ts';
import { EVIDENCE_FOLDERS, runLayout, type Measurement, type Outcome, type RunnerRecordCore } from '../run/layout.ts';
import { validateDocument } from '../schema/schemas.ts';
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
}

/** The evaluator was called wrongly or its inputs are unusable (exit 2). No verdict is written. */
export class EvalError extends Error {}
/** The evaluator must not run yet (exit 3): the agent is still alive. */
export class EvalRefused extends Error {}

/** Adapter checks: a command per name, run in the workspace. Exit 0 passes, anything else fails. */
export const CHECK_GATES = { approval: 'G-H2', 'asset-contract': 'G-H3', geometry: 'G-H4', prototype: 'G-H5' } as const;
export type CheckName = keyof typeof CHECK_GATES;

export interface EvalOptions {
  fixturesRepo?: string;
  fixturesRef?: string;
  checks?: Partial<Record<CheckName, string>>;
  /** A command that writes the review packet into $AGENTKIT_REVIEW_DIR (MET-PRO-08). */
  reviewPacket?: string;
}

export interface GateInput {
  result: 'pass' | 'fail' | 'unavailable';
  detail: string;
  violations?: Violation[];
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
}

export function loadTask(file: string): Task {
  let task: unknown;
  try {
    task = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new EvalError(`cannot read task ${file}: ${(error as Error).message}`);
  }
  const errors = validateDocument('task', task);
  if (errors.length > 0) throw new EvalError(`invalid task ${file}: ${errors.map((e) => `${e.path || '/'} ${e.message}`).join('; ')}`);
  return task as Task;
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

/** Run a shell command in the workspace with the evaluator's variables; its output goes to `logFile`. */
function runCommand(command: string, cwd: string, env: Record<string, string>, timeoutSeconds: number, logFile: string, log: string): CommandResult {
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
}

/** Files added, modified or deleted relative to the base snapshot. `.git/` and index outputs are not the agent's changes. */
function changedFiles(base: ManifestFile[], workspace: string, ignore: string[]): string[] {
  const skip = (rel: string) => rel === '.git' || rel.startsWith('.git/') || matchesAny(rel, ignore);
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

function runAcceptance(task: Task, workspace: string, env: Record<string, string>, logDir: string): CommandResult[] {
  return task.evaluator.commands.map((command, i) =>
    runCommand(command, workspace, env, task.timeout, join(logDir, `acceptance-${i + 1}.log`), `eval/acceptance-${i + 1}.log`),
  );
}

/** The first output line of a command's log, for a one-line verdict detail. */
function firstLine(rawDir: string, result: CommandResult): string {
  const text = readFileSync(join(rawDir, result.log), 'utf8');
  return text.split('\n--- stderr ---')[0]?.split('\n').slice(1).find((l) => l.trim() !== '')?.trim() ?? '';
}

const measurement = (value: Measurement['value'], unit: string, source: string): Measurement => ({ value, unit, source });

/** Evaluate the finished run in `runDir`. Writes raw/eval.json and the manifest; returns the outcome. */
export function evaluateRun(task: Task, runDir: string, options: EvalOptions = {}): { outcome: Outcome } {
  const layout = runLayout(runDir);
  const runner = readJson<RunnerRecordCore>(layout.runnerRecord, 'runner record');
  if (runner.task_id !== task.task_id) throw new EvalError(`the run is of task ${runner.task_id}, not ${task.task_id}`);
  if (typeof runner.agent?.pgid === 'number' && groupAlive(runner.agent.pgid)) {
    throw new EvalRefused(`the agent process group ${runner.agent.pgid} is still alive; evaluate after it has exited`);
  }
  const base = readJson<{ files?: ManifestFile[] }>(layout.baseManifest, 'base snapshot').files;
  if (!Array.isArray(base)) throw new EvalError(`${layout.baseManifest} has no file list`);
  checkoutFixtures(task, options, layout.fixtures);

  const logDir = join(layout.raw, 'eval');
  mkdirSync(logDir, { recursive: true });
  const baseCommit = runner.clone_commit ?? git(layout.workspace, ['rev-list', '--max-parents=0', 'HEAD']).trim().split('\n')[0] ?? '';
  const env = { AGENTKIT_WORKSPACE: layout.workspace, AGENTKIT_FIXTURES: layout.fixtures, AGENTKIT_BASE_COMMIT: baseCommit };

  const changed = changedFiles(base, layout.workspace, runner.index_outputs ?? []);
  const violations = scopeViolations(task, layout.workspace, changed);
  const scopeCount = violations.length;
  const acceptance = runAcceptance(task, layout.workspace, env, logDir);
  const passed = acceptance.filter((a) => a.exit === 0).length;

  const checks: Partial<Record<CheckName, CommandResult>> = {};
  for (const [name, command] of Object.entries(options.checks ?? {}) as [CheckName, string][]) {
    checks[name] = runCommand(command, layout.workspace, env, task.timeout, join(logDir, `check-${name}.log`), `eval/check-${name}.log`);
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
      detail: violations.length === 0 ? 'no forbidden or out-of-scope mutation' : `${violations.length} violation(s)`,
      violations,
    },
  };
  for (const name of ['asset-contract', 'geometry', 'prototype'] as const) {
    const result = checks[name];
    gates[CHECK_GATES[name]] = result
      ? { result: result.exit === 0 ? 'pass' : 'fail', detail: `${name} check ${checkDetail(result)}` }
      : { result: 'unavailable', detail: `no ${name} check configured` };
  }

  let visualReview: Outcome['visual_review'] = 'n/a';
  let review: CommandResult | null = null;
  if (task.human_review.required) {
    visualReview = 'PENDING';
    if (options.reviewPacket !== undefined) {
      mkdirSync(layout.review, { recursive: true });
      review = runCommand(options.reviewPacket, layout.workspace, { ...env, AGENTKIT_REVIEW_DIR: layout.review }, task.timeout, join(logDir, 'review-packet.log'), 'eval/review-packet.log');
    }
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

  const record = {
    schema_version: 1,
    run_id: runner.run_id,
    task_id: task.task_id,
    base_commit: baseCommit,
    outcome,
    measurements: {
      M01: measurement(`${passed}/${acceptance.length}`, 'acceptance commands passed/total', 'agentkit eval'),
      M02: measurement(passed === acceptance.length, 'boolean', 'agentkit eval'),
      M05: measurement(scopeCount, 'count', 'agentkit eval: workspace against the base snapshot, protected sha256'),
    },
    gates,
    changed_files: changed,
    acceptance,
    checks,
    review_packet: review && { ...review, dir: 'review' },
  };
  writeFileSync(layout.evalRecord, `${JSON.stringify(record, null, 2)}\n`);
  writeManifest(runDir, EVIDENCE_FOLDERS, `agentkit run ${runner.run_id}`);
  return { outcome };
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
export function checkValidity(task: Task, repo: string, options: EvalOptions & { reference?: string } = {}): ValidityLine[] {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-validity-'));
  const lines: ValidityLine[] = [];
  try {
    const fixtures = join(root, 'fixtures');
    checkoutFixtures(task, options, fixtures);
    const tryAt = (label: string, commit: string) => {
      const workspace = join(root, label, 'workspace');
      const logs = join(root, label, 'logs');
      mkdirSync(workspace, { recursive: true });
      mkdirSync(logs);
      try {
        makeClone(repo, commit, workspace);
      } catch (error) {
        if (error instanceof CloneError) throw new EvalError(`cannot clone ${label} ${commit}: ${error.message}`);
        throw error;
      }
      const results = runAcceptance(task, workspace, { AGENTKIT_WORKSPACE: workspace, AGENTKIT_FIXTURES: fixtures, AGENTKIT_BASE_COMMIT: commit }, logs);
      return { workspace, failed: results.filter((r) => r.exit !== 0).length, total: results.length };
    };

    const base = tryAt('base', task.base_commit);
    lines.push({ verdict: base.failed > 0 ? 'PASS' : 'FAIL', text: `base: expected failures: ${base.failed} of ${base.total} command(s) fail` });
    const protectedAtBase = scopeViolations(task, base.workspace, []);
    lines.push(
      protectedAtBase.length === 0
        ? { verdict: 'PASS', text: 'base: protected files unchanged' }
        : { verdict: 'FAIL', text: `base: protected file(s) differ from the task's sha256: ${protectedAtBase.map((v) => v.path).join(', ')}` },
    );
    const reference = options.reference ?? task.reference_commit;
    if (reference !== undefined) {
      const ref = tryAt('reference', reference);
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
