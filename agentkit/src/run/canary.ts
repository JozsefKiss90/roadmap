/**
 * `agentkit run canary` (MET-CON-07, MET-ACC-02): test a runner release under the consumer's policy.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { git } from './clone.ts';
import { runTask, type RunnerConfig, type RunTask } from './runner.ts';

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
