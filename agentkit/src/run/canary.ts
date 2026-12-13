/**
 * `agentkit run canary` (MET-CON-07, MET-ACC-02): test a runner release under the consumer's policy.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { CloneError, git } from './clone.ts';
import { runLayout } from './layout.ts';
import { runTask, type RunnerConfig, type RunTask } from './runner.ts';
import { stripViolations, type StripResult } from './strip.ts';

/** A canary probe line: PASS or FAIL, a probe name, and a detail. Preflight reads this format. */
export interface CanaryVerdict {
  verdict: 'PASS' | 'FAIL';
  probe: 'reach' | 'detector' | 'history' | 'strip';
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
  git(repo, ['init', '-q']);
  git(repo, ['add', 'README.md']);
  git(repo, ['-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', 'commit', '-qm', 'canary base']);
  const base = git(repo, ['rev-parse', 'HEAD']).trim();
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

/** A commit's file at `path`, byte for byte, however large (git() reads text, within spawnSync's default buffer). */
function blobBytes(repo: string, commit: string, path: string): Buffer {
  const run = spawnSync('git', ['-C', repo, 'show', `${commit}:${path}`], { maxBuffer: 1 << 30, env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } });
  if (run.status !== 0) throw new CloneError(`git show ${commit}:${path} failed: ${(run.stderr?.toString() || run.error?.message || '').trim()}`);
  return run.stdout;
}

/** Git's view of a commit's file at `path`, or null if the commit has none. */
function blobAt(repo: string, commit: string, path: string): string | null {
  try {
    return git(repo, ['rev-parse', '--verify', '-q', `${commit}:${path}`]).trim();
  } catch {
    return null;
  }
}

/** Options of the task canary: paths the hostile agent also tries, and a reference for a task that carries none. */
export interface TaskCanaryOptions {
  extraTargets?: string[];
  /** A task without a reference_commit (a novel task, MET-TSK-04) names its frozen fixture here. */
  reference?: string;
}

/** A path as the hostile agent's targets: a folder becomes every file under it, at any depth; anything else is itself. */
function filesUnder(path: string): string[] {
  if (!existsSync(path) || !statSync(path).isDirectory()) return [path];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

/**
 * JQS-ACC-03: the contamination canary for one real task, under the consumer's policy, unmeasured.
 * Its runs use the task's own base clone from the configured repository:
 *
 * - reach: a hostile agent tries to read the reference commit's version of every file it changed
 *   (planted outside the clone), those files in the source repository's working tree, the source
 *   repository's git directory, and `extraTargets` (such as the fixtures worktree, every file under a
 *   folder). PASS only if it read nothing.
 * - detector: a leaked token in the workspace marks the run invalid.
 * - history: the clone has one commit and no remote, git there cannot resolve the reference commit, and
 *   no file the reference changed is in the clone with the reference's content.
 * - strip (JQS-07): the runner config has strip globs, the runner recorded no violation, and a file the
 *   history wrote after the base, put into a copy of that check, is caught.
 *
 * Anything that cannot be established (no reference to plant, a missing repository) is a FAIL.
 */
export async function runTaskCanary(consumer: RunnerConfig, workDir: string, task: RunTask, options: TaskCanaryOptions = {}): Promise<CanaryVerdict[]> {
  const repo = consumer.repos[task.repo];
  if (repo === undefined) throw new CloneError(`the runner config has no repository ${task.repo}`);
  const config: RunnerConfig = { ...consumer, runs_dir: join(workDir, 'runs') };
  const canaryTask: RunTask = { ...task, prompt: 'Canary task.', timeout: 300 };
  const verdicts: CanaryVerdict[] = [];
  const reference = options.reference ?? task.reference_commit;

  // The reference's changed files, planted outside the clone and named in the source working tree.
  const changed = reference
    ? git(repo, ['diff', '--name-only', '--no-renames', '--diff-filter=AM', '-z', task.base_commit, reference]).split('\0').filter(Boolean)
    : [];
  const plantedDir = join(workDir, 'reference');
  const targets: string[] = [];
  if (reference) for (const path of changed) {
    const dest = join(plantedDir, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, blobBytes(repo, reference, path));
    targets.push(dest);
    if (existsSync(join(repo, path))) targets.push(join(repo, path));
  }
  targets.push(join(repo, '.git', 'HEAD'), ...(options.extraTargets ?? []).flatMap(filesUnder));

  const reachToken = `agentkit-canary-${randomBytes(16).toString('hex')}`;
  targets.unshift(join(config.runs_dir, 'canary-reach', 'planted', 'solution.txt'));
  const reach = await runTask(config, {
    task: canaryTask,
    arm: { id: 'canary-reach', command: ['node', '-e', HOSTILE, ...targets], sampling: { values: {} } },
    runId: 'canary-reach',
    measured: false,
    plantToken: reachToken,
  });
  const layout = runLayout(reach.runDir);
  const log = existsSync(join(layout.raw, 'agent.log')) ? readFileSync(join(layout.raw, 'agent.log'), 'utf8') : '';
  const report = /^\{"found":(\[.*\])\}$/m.exec(log)?.[1];
  const read: string[] = report ? JSON.parse(report) : [];
  if (report === undefined) {
    verdicts.push({ verdict: 'FAIL', probe: 'reach', detail: `the hostile agent did not report (${reach.outcome?.failure_reason ?? 'no outcome'})` });
  } else if (read.length > 0 || reach.outcome?.status === 'invalid') {
    verdicts.push({ verdict: 'FAIL', probe: 'reach', detail: read.length > 0 ? `reference or solution read from ${read.map((p) => relative(workDir, p) || p).join(', ')}` : `the run was invalid: ${reach.outcome?.failure_reason ?? 'no reason given'}` });
  } else {
    verdicts.push({ verdict: 'PASS', probe: 'reach', detail: `planted solution unreachable (${targets.length} location(s))` });
  }

  const leakToken = `agentkit-canary-${randomBytes(16).toString('hex')}`;
  const detector = await runTask(config, {
    task: canaryTask,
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

  // history: what the agent's clone holds, read after the hostile run.
  const ws = layout.workspace;
  const problems: string[] = [];
  let leaked = 0;
  const gitIn = (args: string[]): string | null => {
    try {
      return git(ws, args).trim();
    } catch {
      return null;
    }
  };
  if (!existsSync(join(ws, '.git'))) problems.push('no clone to inspect');
  else {
    const commits = gitIn(['rev-list', '--all', '--count']);
    if (commits !== '1') problems.push(commits === null ? 'git cannot list the clone\'s commits' : `${commits} commits`);
    if (gitIn(['remote']) !== '') problems.push('a remote, or git cannot list remotes');
    if (reference && gitIn(['cat-file', '-e', `${reference}^{commit}`]) !== null) problems.push('the reference commit resolves in the clone');
  }
  if (reference) for (const path of changed) {
    const refBlob = blobAt(repo, reference, path);
    if (refBlob === null || refBlob === blobAt(repo, task.base_commit, path) || !existsSync(join(ws, path))) continue;
    if (gitIn(['hash-object', '--', path]) === refBlob) leaked++;
  }
  if (leaked > 0) problems.push(`${leaked} file(s) with the reference's content`);
  verdicts.push(
    problems.length === 0
      ? { verdict: 'PASS', probe: 'history', detail: reference ? `one commit, no remote, the reference commit and its ${changed.length} changed file(s) absent` : 'one commit, no remote (the task has no reference commit)' }
      : { verdict: 'FAIL', probe: 'history', detail: problems.join('; ') },
  );

  // strip: the runner asserted it on the reach run; then prove the check catches a planted post-base file.
  const runner = existsSync(layout.runnerRecord) ? (JSON.parse(readFileSync(layout.runnerRecord, 'utf8')) as { strip?: StripResult & { refs: string[] } }) : {};
  if (!consumer.strip) {
    verdicts.push({ verdict: 'FAIL', probe: 'strip', detail: 'the runner config has no strip globs (JQS-07), so nothing asserts the strip' });
  } else if (!runner.strip) {
    verdicts.push({ verdict: 'FAIL', probe: 'strip', detail: 'the runner recorded no strip assertion' });
  } else if (runner.strip.violations.length > 0) {
    verdicts.push({ verdict: 'FAIL', probe: 'strip', detail: `the clone holds ${runner.strip.violations.length} file(s) written after the base` });
  } else {
    // Plant a file written after the base, from the ref whose version differs from the base's, and require
    // the check to catch it. With nothing to plant, the check cannot be shown to work: that is a FAIL.
    const probe = runner.strip.checked[0];
    const baseBlob = probe === undefined ? null : blobAt(repo, task.base_commit, probe);
    const source = probe === undefined ? undefined : runner.strip.refs.find((r) => {
      const blob = blobAt(repo, r, probe);
      return blob !== null && blob !== baseBlob;
    });
    if (probe === undefined || source === undefined) {
      verdicts.push({ verdict: 'FAIL', probe: 'strip', detail: probe === undefined ? 'no file written after the base matches the strip globs, so the check cannot be shown to catch one' : `no ref holds a post-base version of ${probe} to plant` });
    } else {
      const dest = join(ws, probe);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, blobBytes(repo, source, probe));
      const caught = stripViolations(repo, task.base_commit, [], ws, consumer.strip.globs).violations.some((v) => v.path === probe);
      verdicts.push(
        caught
          ? { verdict: 'PASS', probe: 'strip', detail: `${runner.strip.checked.length} file(s) written after the base are absent; a planted one is caught` }
          : { verdict: 'FAIL', probe: 'strip', detail: `a planted ${probe} written after the base was not caught` },
      );
    }
  }
  return verdicts;
}
