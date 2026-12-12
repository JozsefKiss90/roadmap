import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EvidenceError, archiveRun, retain, scanEvidence, verifyManifest } from '../../src/evidence/evidence.ts';
import { writeManifest } from '../../src/run/evidence.ts';

// Built by concatenation so the boundary lint does not read them as home paths in this file.
const HOME_U = '/' + 'home/alice';
const MAC_U = '/' + 'Users/alice';
const HOME_S = '/' + 'home/someone';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
const agentkit = (...args: string[]) => spawnSync(process.execPath, [...NODE_FLAGS, CLI, ...args], { encoding: 'utf8' });

const RULES = {
  scope: ['TO/runs/**', 'TO/experiments/**'],
  allow: ['TO/runs/*/manifest.json', 'TO/runs/*/run.json', 'TO/runs/*/pf.json', 'TO/runs/RETENTION.md', 'TO/experiments/*/GATE.md', 'TO/experiments/*/results.json'],
};

function tempDir(t: { after: (fn: () => void) => void }, prefix: string) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A synthetic finished run: raw output, a run record and its manifest. */
function syntheticRun(t: { after: (fn: () => void) => void }, runId = 'scr1-t1-control-r1', experiment = 'scr1') {
  const runs = tempDir(t, 'agentkit-runs-');
  const runDir = join(runs, runId);
  mkdirSync(join(runDir, 'raw'), { recursive: true });
  writeFileSync(join(runDir, 'raw', 'runner.json'), JSON.stringify({ run_id: runId, experiment_id: experiment }));
  writeFileSync(join(runDir, 'raw', 'agent.log'), 'synthetic agent output\n');
  writeFileSync(join(runDir, 'run.json'), '{"schema_version": 2}\n');
  writeManifest(runDir, ['raw', 'review'], `agentkit run ${runId}`);
  return { runs, runDir, runId };
}

test('the scan passes committed run records and manifests', () => {
  const result = scanEvidence(
    [
      { path: 'TO/runs/r1/run.json', text: '{"pins": {"commits": {"task": "abc"}}, "measurements": {"M06": {"value": 450, "unit": "tokens", "source": "token ledger token-ledger.py"}}}' },
      { path: 'TO/runs/r1/manifest.json', text: '{"files": [{"path": "raw/agent.log", "size": 1, "sha256": "aa"}]}' },
      { path: 'framework-map/src/main.ts', text: `anything outside the scope is not scanned: ${HOME_S}/` },
    ],
    RULES,
  );
  assert.deepEqual(result, []);
});

test('a planted secret, a /home/ dump and a session-text file are each rejected (TOK-EVD-03)', () => {
  const rejected = (path: string, text: string) => scanEvidence([{ path, text }], RULES).map((f) => f.rule);
  assert.deepEqual(rejected('TO/runs/r1/run.json', '{"note": "key sk-abcdefghijklmnopqrstuvwxyz123456"}'), ['secret']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', '{"note": "-----BEGIN OPENSSH PRIVATE KEY-----"}'), ['secret']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', '{"api_key": "f00dfeedf00dfeedf00dfeed"}'), ['secret']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', `{"source": "${HOME_U}/AI/tools/token-ledger.py"}`), ['home-path']);
  assert.deepEqual(rejected('TO/experiments/e1/results.json', `{"path": "${MAC_U}/x"}`), ['home-path']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', '{"messages": [{"role": "user", "content": "build the panel"}]}'), ['session-text']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', `{"prompt": "${'Implement the thing. '.repeat(20)}"}`), ['session-text']);
  assert.deepEqual(rejected('TO/runs/r1/run.json', 'SQLite format 3\u0000...'), ['session-text']);
  assert.deepEqual(rejected('TO/runs/r1/raw/agent.log', 'harmless'), ['not-allowed']);
  assert.deepEqual(rejected('TO/runs/r1/prompt.txt', 'harmless'), ['not-allowed']);
});

test('evidence scan --staged scans what is about to be committed', (t) => {
  const repo = tempDir(t, 'agentkit-scan-');
  const git = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' });
  git('init', '-q');
  writeFileSync(join(repo, 'evidence.json'), JSON.stringify({ schema_version: 1, ...RULES }));
  mkdirSync(join(repo, 'TO', 'runs', 'r1'), { recursive: true });
  writeFileSync(join(repo, 'TO', 'runs', 'r1', 'run.json'), '{"ok": true}\n');
  git('add', '-A');
  let scan = agentkit('evidence', 'scan', '--staged', '--repo', repo, '--config', join(repo, 'evidence.json'));
  assert.equal(scan.status, 0, scan.stdout + scan.stderr);
  writeFileSync(join(repo, 'TO', 'runs', 'r1', 'run.json'), `{"source": "${HOME_U}/x"}\n`);
  git('add', '-A');
  scan = agentkit('evidence', 'scan', '--staged', '--repo', repo, '--config', join(repo, 'evidence.json'));
  assert.equal(scan.status, 1);
  assert.match(scan.stdout, /TO\/runs\/r1\/run\.json:1 home-path/);
});

test('archive a synthetic run, re-hash it, corrupt one byte, and see the mismatch (TOK-EVD-05, TOK-EVD-06)', (t) => {
  const { runDir, runId } = syntheticRun(t);
  const archive = tempDir(t, 'agentkit-archive-');
  chmodSync(archive, 0o700);
  const archived = archiveRun(runDir, archive, 'qualification');
  assert.equal(archived.dir, join(archive, 'qualification', runId));
  assert.match(archived.manifest_sha256, /^[0-9a-f]{64}$/);
  assert.equal(statSync(archived.dir).mode & 0o777, 0o700);
  assert.deepEqual(verifyManifest(archived.dir), []);

  const log = join(archive, 'integrity.log');
  let cli = agentkit('evidence', 'verify', archived.dir, '--log', log);
  assert.equal(cli.status, 0, cli.stdout + cli.stderr);

  const file = join(archived.dir, 'raw', 'agent.log');
  chmodSync(file, 0o600);
  const bytes = readFileSync(file);
  bytes[0] = (bytes[0] as number) ^ 1;
  writeFileSync(file, bytes);
  assert.deepEqual(verifyManifest(archived.dir).map((m) => `${m.kind} ${m.path}`), ['changed raw/agent.log']);
  cli = agentkit('evidence', 'verify', archived.dir, '--log', log);
  assert.equal(cli.status, 1);
  assert.match(cli.stdout, /changed raw\/agent\.log/);
  const lines = readFileSync(log, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[1] as string, /MISMATCH/);
});

test('the archive refuses an archive root others can read, an unknown class and a second copy', (t) => {
  const { runDir } = syntheticRun(t);
  const archive = tempDir(t, 'agentkit-archive-');
  chmodSync(archive, 0o755);
  assert.throws(() => archiveRun(runDir, archive, 'screening'), EvidenceError);
  chmodSync(archive, 0o700);
  assert.throws(() => archiveRun(runDir, archive, 'favourites'), EvidenceError);
  archiveRun(runDir, archive, 'screening');
  assert.throws(() => archiveRun(runDir, archive, 'screening'), EvidenceError);
});

test('verify reports missing and unlisted files too', (t) => {
  const { runDir } = syntheticRun(t);
  rmSync(join(runDir, 'raw', 'agent.log'));
  writeFileSync(join(runDir, 'raw', 'extra.txt'), 'x');
  assert.deepEqual(verifyManifest(runDir).map((m) => `${m.kind} ${m.path}`), ['missing raw/agent.log', 'unlisted raw/extra.txt']);
});

test('retention deletes screening raw output 90 days after the outcome, and logs it (TOK-EVD-04)', (t) => {
  const { runs, runDir, runId } = syntheticRun(t);
  const other = join(runs, 'q1-t1-control-r1');
  mkdirSync(join(other, 'raw'), { recursive: true });
  writeFileSync(join(other, 'raw', 'runner.json'), JSON.stringify({ run_id: 'q1-t1-control-r1', experiment_id: 'q1' }));
  writeManifest(other, ['raw'], 'q1');
  const log = join(runs, 'RETENTION.md');
  const outcomes = { scr1: { class: 'screening', outcome_date: '2026-09-01' }, q1: { class: 'qualification', outcome_date: '2026-01-01' } };

  // Day 89: nothing is due.
  assert.deepEqual(retain(runs, outcomes, { log, now: new Date('2026-11-29T00:00:00Z'), apply: true }), []);
  // Day 91, dry run: listed, not deleted.
  const due = retain(runs, outcomes, { log, now: new Date('2026-12-01T00:00:00Z'), apply: false });
  assert.deepEqual(due.map((d) => d.run_id), [runId]);
  assert.ok(existsSync(join(runDir, 'raw')));
  // Applied: the raw folder goes, the manifest and run record stay, and a line is logged.
  retain(runs, outcomes, { log, now: new Date('2026-12-01T00:00:00Z'), apply: true });
  assert.equal(existsSync(join(runDir, 'raw')), false);
  assert.ok(existsSync(join(runDir, 'manifest.json')) && existsSync(join(runDir, 'run.json')));
  assert.ok(existsSync(join(other, 'raw')), 'qualification evidence is never deleted by retention');
  assert.match(readFileSync(log, 'utf8'), new RegExp(`\\| 2026-12-01 \\| ${runId} \\| scr1 \\| screening \\| 2026-09-01 \\| [0-9a-f]{64} \\|`));
});
