#!/usr/bin/env node
/**
 * Per-criterion validity of the suite's held-out evaluators (JQS-ACC-01, JQS-12), and the comparison of
 * two such runs. `agentkit eval validity` gives one line per task; this keeps every `PASS|FAIL <id>` line,
 * so a change to the evaluators' shared code can be shown to change no verdict and no criterion.
 *
 *   node TO/jarvis/tasks/validity.mjs run --fixtures-ref <commit> --out <dir> [--tasks H01,N07,...] [--states base,reference] [--slow-reader <seconds>] [--to-file]
 *   node TO/jarvis/tasks/validity.mjs compare <before-dir> <after-dir>
 *
 * run      For each task, at its base and at its reference: a one-commit clone of the base (as the runner
 *          makes it), the reference put on top, and `node fixtures/<id>/evaluate.mjs` from the fixtures
 *          branch archived at --fixtures-ref, with stdout a pipe (how `agentkit eval` captures it).
 *          The reference is the one each task was accepted on (TO/jarvis/tasks/README.md):
 *            H          the task's reference_commit, its tree over the clone, uncommitted
 *            N01-N07    fixtures/solutions/<id>.patch, committed on top with `git am`
 *            N08        the local branch token-optimisation/ref-N08, its tree over the clone, uncommitted
 *            C01-C03    fixtures/solutions/<id>.patch, applied uncommitted
 *          Writes <out>/<id>-<state>.log (the whole output) and <out>/summary.json.
 *          --slow-reader <seconds> puts a reader between the evaluator and the log that reads nothing for
 *          that long: the pipe is then full when the evaluator ends, which is when an evaluator that exits
 *          without draining loses the end of its log (JQS-12). --to-file sends stdout to a file instead of
 *          a pipe: a file is written synchronously, so the whole output is kept whatever the evaluator
 *          does at its end. It is how the criteria of an evaluator whose piped log was cut are read.
 * compare  Prints a table: per task and state the verdict, the criteria as `PASS|FAIL <id>`, whether they
 *          are identical in both runs, and whether each log ends with its verdict line. Exit 1 on a difference.
 *
 * CPU only: JQS_ALLOW_GPU is removed from the environment, so a criterion that needs the GPU fails closed
 * (N03-AC4, and with it N08). Browser checks are serialised by the evaluators' own lock. Clones are made
 * under the system temp folder and removed after each run. Only committed git objects are read from the
 * task repositories.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROADMAP = dirname(dirname(dirname(HERE)));
const REPOS = {
  roadmap: ROADMAP,
  'agentic-os': process.env.AOS_REPO ?? join(homedir(), 'Code', 'agentic-os'),
  ai: process.env.AI_REPO ?? join(homedir(), 'AI'),
};
/** Git with no user or system configuration, as the runner's clone is made (agentkit/src/run/clone.ts). */
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };

function sh(command, args, options = {}) {
  const r = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 30, env: GIT_ENV, ...options });
  if (r.status !== 0) throw new Error(`${command} ${args.join(' ').slice(0, 200)} failed: ${(r.stderr || r.error?.message || '').trim().slice(0, 400)}`);
  return r.stdout;
}
const git = (cwd, ...args) => sh('git', args, { cwd });
const archiveInto = (repo, treeish, dir) => sh('bash', ['-o', 'pipefail', '-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'archive', repo, treeish, dir]);

/** A one-commit clone of `repo` at `commit` in `dir` (the runner's makeClone). */
function makeClone(repo, commit, dir) {
  mkdirSync(dir, { recursive: true });
  archiveInto(repo, commit, dir);
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', 'commit', '-qm', 'base', '--allow-empty', '--date', '2000-01-01T00:00:00Z');
}

/** `repo`'s tree at `ref` over the clone, uncommitted (the runner's overlayTree). */
function overlayTree(repo, ref, dir) {
  for (const entry of readdirSync(dir)) if (entry !== '.git') rmSync(join(dir, entry), { recursive: true, force: true });
  archiveInto(repo, ref, dir);
}

/** Put the task's reference on top of the clone; returns how, in words. */
function applyReference(task, repo, dir, fixtures) {
  const patch = join(fixtures, 'fixtures', 'solutions', `${task.task_id}.patch`);
  if (task.category === 'H') {
    overlayTree(repo, task.reference_commit, dir);
    return `reference_commit ${task.reference_commit.slice(0, 7)} over the clone, uncommitted`;
  }
  if (task.task_id === 'N08') {
    const ref = git(repo, 'rev-parse', '--verify', 'token-optimisation/ref-N08^{commit}').trim();
    overlayTree(repo, ref, dir);
    return `token-optimisation/ref-N08 ${ref.slice(0, 7)} over the clone, uncommitted`;
  }
  if (!existsSync(patch)) throw new Error(`no accepted implementation: fixtures/solutions/${task.task_id}.patch is not on the fixtures ref`);
  if (task.category === 'N') {
    git(dir, '-c', 'user.name=fixture', '-c', 'user.email=fixture@localhost', 'am', '-q', patch);
    return `fixtures/solutions/${task.task_id}.patch committed on top (git am)`;
  }
  git(dir, 'apply', patch);
  return `fixtures/solutions/${task.task_id}.patch applied, uncommitted`;
}

const ROW = /^(PASS|FAIL) ([A-Za-z0-9][A-Za-z0-9._-]*): (.*)$/;
const VERDICT = /^evaluator: (PASS|FAIL)\b.*$/;

/** The criteria and the verdict of an evaluator's stdout. */
function parse(stdout) {
  const lines = stdout.split('\n');
  const rows = [];
  let verdict = null;
  for (const line of lines) {
    const m = ROW.exec(line);
    if (m) rows.push({ status: m[1], id: m[2], detail: m[3] });
    const v = VERDICT.exec(line);
    if (v) verdict = line;
  }
  const last = lines.filter((l) => l.trim() !== '').pop() ?? '';
  return { rows, verdict, last_line: last.slice(0, 200), ends_with_verdict: VERDICT.test(last) };
}

function runCommand(args) {
  const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const ref = value('--fixtures-ref');
  const out = value('--out');
  if (!ref || !out) throw new Error('give --fixtures-ref <commit> and --out <dir>');
  const states = (value('--states') ?? 'base,reference').split(',');
  const wanted = value('--tasks')?.split(',');
  const slow = Number(value('--slow-reader') ?? 0);
  const toFile = process.argv.includes('--to-file');
  const ids = readdirSync(HERE).filter((f) => /^[A-Z]\d\d\.json$/.test(f)).map((f) => f.slice(0, -5)).filter((id) => !wanted || wanted.includes(id)).sort();
  const outDir = resolve(out);
  mkdirSync(outDir, { recursive: true });
  const commit = git(ROADMAP, 'rev-parse', '--verify', `${ref}^{commit}`).trim();
  const root = mkdtempSync(join(tmpdir(), 'jqs-validity-'));
  const fixtures = join(root, 'fixtures');
  mkdirSync(fixtures);
  archiveInto(ROADMAP, commit, fixtures);
  const summaryFile = join(outDir, 'summary.json');
  const summary = existsSync(summaryFile) ? JSON.parse(readFileSync(summaryFile, 'utf8')) : { schema_version: 1, fixtures_commit: commit, stdout: 'pipe', gpu: false, results: {} };
  if (summary.fixtures_commit !== commit) throw new Error(`${summaryFile} is of fixtures ${summary.fixtures_commit}, not ${commit}`);
  const env = { ...process.env };
  delete env.JQS_ALLOW_GPU;
  try {
    for (const id of ids) {
      const task = JSON.parse(readFileSync(join(HERE, `${id}.json`), 'utf8'));
      const repo = REPOS[task.repo];
      for (const state of states) {
        const workspace = join(root, `${id}-${state}`);
        const started = Date.now();
        let entry;
        try {
          makeClone(repo, task.base_commit, workspace);
          const how = state === 'reference' ? applyReference(task, repo, workspace, fixtures) : `one-commit clone of ${task.base_commit.slice(0, 7)}`;
          const command = `node "$AGENTKIT_FIXTURES/fixtures/${id}/evaluate.mjs"`;
          // stdout and stderr are pipes, read to the end, as agentkit eval's host executor does. With
          // --slow-reader the reader of stdout starts late, so the pipe is full when the evaluator ends.
          // With --to-file stdout is a file, which a process writes synchronously: nothing can be lost, whatever the evaluator does at its end.
          const kept = join(outDir, `${id}-${state}.stdout`);
          const piped = toFile ? `${command} > "${kept}"` : slow > 0 ? `set -o pipefail; ${command} | { sleep ${slow}; cat; }` : command;
          const r = spawnSync('bash', ['-c', piped], {
            cwd: workspace,
            encoding: 'utf8',
            env: { ...env, AGENTKIT_WORKSPACE: workspace, AGENTKIT_FIXTURES: fixtures, AGENTKIT_BASE_COMMIT: task.base_commit },
            timeout: task.timeout * 1000,
            killSignal: 'SIGKILL',
            maxBuffer: 1 << 30,
          });
          const stdout = toFile && existsSync(kept) ? readFileSync(kept, 'utf8') : (r.stdout ?? '');
          if (toFile) rmSync(kept, { force: true });
          writeFileSync(join(outDir, `${id}-${state}.log`), `$ ${command}   # fixtures ${commit}, workspace: ${how}${toFile ? ', stdout to a file' : ''}\n${stdout}\n--- stderr ---\n${r.stderr ?? ''}\n--- exit ${r.status} ---\n`);
          entry = { workspace: how, exit: r.status, timed_out: r.error?.code === 'ETIMEDOUT', seconds: Math.round((Date.now() - started) / 1000), ...parse(stdout) };
        } catch (error) {
          entry = { workspace: 'not made', exit: null, error: error.message, seconds: Math.round((Date.now() - started) / 1000), rows: [], verdict: null, last_line: '', ends_with_verdict: false };
        } finally {
          rmSync(workspace, { recursive: true, force: true });
        }
        summary.results[`${id}-${state}`] = entry;
        writeFileSync(summaryFile, `${JSON.stringify(summary, null, 2)}\n`);
        console.log(`${id} ${state}: exit ${entry.exit}, ${entry.verdict ?? entry.error ?? 'no verdict line'}, ${entry.rows.map((r) => `${r.status} ${r.id}`).join(', ')} (${entry.seconds} s, ends with verdict: ${entry.ends_with_verdict})`);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const cell = (e) => (e ? `${e.verdict ? e.verdict.replace('evaluator: ', '') : `no verdict (exit ${e.exit})`}` : 'not run');
const criteria = (e) => (e ? e.rows.map((r) => `${r.status} ${r.id}`).join(' ') : '');

function compareCommand(args) {
  const [beforeDir, afterDir] = args;
  if (!beforeDir || !afterDir) throw new Error('give <before-dir> <after-dir>');
  const before = JSON.parse(readFileSync(join(beforeDir, 'summary.json'), 'utf8'));
  const after = JSON.parse(readFileSync(join(afterDir, 'summary.json'), 'utf8'));
  const keys = [...new Set([...Object.keys(before.results), ...Object.keys(after.results)])].sort();
  console.log(`before: fixtures ${before.fixtures_commit.slice(0, 7)}; after: fixtures ${after.fixtures_commit.slice(0, 7)}; stdout a pipe, CPU only\n`);
  console.log('| Task | State | Before | After | Criteria (after) | Identical | Log ends with its verdict (before / after) |');
  console.log('|---|---|---|---|---|---|---|');
  let differ = 0;
  for (const key of keys) {
    const [id, state] = key.split('-');
    const b = before.results[key];
    const a = after.results[key];
    const same = !!b && !!a && b.exit === a.exit && b.exit !== null && cell(b) === cell(a) && criteria(b) === criteria(a) && b.rows.length > 0;
    if (!same) differ++;
    console.log(`| ${id} | ${state} | ${cell(b)} | ${cell(a)} | ${criteria(a)} | ${same ? 'yes' : '**no**'} | ${b?.ends_with_verdict ? 'yes' : 'no'} / ${a?.ends_with_verdict ? 'yes' : 'no'} |`);
  }
  console.log(`\n${keys.length} evaluator run(s) compared, ${differ} differ`);
  process.exitCode = differ === 0 ? 0 : 1;
}

try {
  const [command, ...rest] = process.argv.slice(2);
  if (command === 'run') runCommand(rest);
  else if (command === 'compare') compareCommand(rest);
  else throw new Error('usage: validity.mjs run --fixtures-ref <commit> --out <dir> [--tasks a,b] [--states base,reference] [--slow-reader <seconds>] | compare <before-dir> <after-dir>');
} catch (error) {
  console.error(`validity: ${error.message}`);
  process.exitCode = 2;
}
