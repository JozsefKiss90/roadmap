import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LedgerError, readLedger } from '../../src/collect/ledger.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const REPO = dirname(PACKAGE);
const FIXTURE = join(PACKAGE, 'test', 'collect', 'fixtures', 'ledger-v1.jsonl');
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

/** A stand-in for the inference repository: a git repo whose ledger command prints `output` and logs its arguments. */
function stubLedger(t: { after: (fn: () => void) => void }, output: string) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-ledger-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'inference');
  mkdirSync(join(repo, 'tools'), { recursive: true });
  writeFileSync(join(repo, 'tools', 'output.txt'), output);
  const command = join(repo, 'tools', 'ledger');
  writeFileSync(command, `#!/bin/sh\necho "$@" > "${join(root, 'args.txt')}"\ncat "${join(repo, 'tools', 'output.txt')}"\n`);
  chmodSync(command, 0o755);
  const git = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'ledger');
  const commit = git('rev-parse', 'HEAD').stdout.trim();
  return { root, command, commit, args: () => readFileSync(join(root, 'args.txt'), 'utf8').trim() };
}

test('the recorded format-1 ledger parses, with --json passed and the inference commit recorded', (t) => {
  const stub = stubLedger(t, readFileSync(FIXTURE, 'utf8'));
  const ledger = readLedger(stub.command, ['--since', '30 min ago']);
  assert.equal(stub.args(), '--json --since 30 min ago');
  assert.equal(ledger.ledger_format, 1);
  assert.equal(ledger.commit, stub.commit);
  assert.equal(ledger.dirty, false);
  assert.equal(ledger.rows.length, 2);
  assert.equal(ledger.rows[0]?.prompt_total, 18234);
  assert.equal(ledger.rows[1]?.draft_accepted, 71);
});

test('a JSON array of rows parses the same as JSON lines', (t) => {
  const rows = readFileSync(FIXTURE, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const stub = stubLedger(t, JSON.stringify(rows));
  assert.equal(readLedger(stub.command, []).rows.length, 2);
});

test('an unknown ledger_format major version fails closed', (t) => {
  const row = { ...JSON.parse(readFileSync(FIXTURE, 'utf8').split('\n')[0] as string), ledger_format: 2 };
  const stub = stubLedger(t, `${JSON.stringify(row)}\n`);
  assert.throws(() => readLedger(stub.command, []), (e) => e instanceof LedgerError && /ledger_format 2/.test(e.message));
  const minor = stubLedger(t, `${JSON.stringify({ ...row, ledger_format: '1.3' })}\n`);
  assert.equal(readLedger(minor.command, []).ledger_format, 1, 'a newer minor version is add-only and accepted');
});

test('a row missing a contract field, or output that is not JSON, fails closed', (t) => {
  const { prefill_s: _dropped, ...row } = JSON.parse(readFileSync(FIXTURE, 'utf8').split('\n')[0] as string);
  const missing = stubLedger(t, `${JSON.stringify(row)}\n`);
  assert.throws(() => readLedger(missing.command, []), (e) => e instanceof LedgerError && /prefill_s/.test(e.message));
  const garbage = stubLedger(t, 'time,service\n');
  assert.throws(() => readLedger(garbage.command, []), LedgerError);
});

/** The `/ledger` command's shell line, run the way OpenCode runs it: $1 is the label, $2 the since time. */
function runLedgerCommand(env: Record<string, string | undefined>) {
  const text = readFileSync(join(REPO, '.opencode', 'commands', 'ledger.md'), 'utf8');
  const line = /^!`(.*)`$/m.exec(text)?.[1];
  assert.ok(line, 'the command file has one shell line');
  const clean = Object.fromEntries(Object.entries({ ...process.env, ...env }).filter(([, v]) => v !== undefined)) as Record<string, string>;
  return spawnSync('bash', ['-c', line, 'ledger', 'my-label', '30 min ago'], { cwd: REPO, encoding: 'utf8', env: clean });
}

test('/ledger runs the configured ledger and fails with a clear message when none is configured', (t) => {
  const stub = stubLedger(t, 'row-1\nsummary-line\n');
  const config = join(stub.root, 'config.json');
  writeFileSync(config, '{}\n');
  const unset = runLedgerCommand({ TOKEN_LEDGER: undefined, TOKEN_LEDGER_CONFIG: config });
  assert.notEqual(unset.status, 0);
  assert.match(unset.stderr, /no ledger configured: set TOKEN_LEDGER or ledger\.command in /);
  assert.doesNotMatch(unset.stdout, /row-1/);

  const viaEnv = runLedgerCommand({ TOKEN_LEDGER: stub.command, TOKEN_LEDGER_CONFIG: config });
  assert.equal(viaEnv.status, 0, viaEnv.stderr);
  assert.match(viaEnv.stdout, /summary-line/);
  assert.match(viaEnv.stdout, new RegExp(`^ledger repository commit: ${stub.commit}$`, 'm'), 'TOK-ARC-05: the inference commit is recorded');
  assert.equal(stub.args(), '--summary --label my-label');

  writeFileSync(config, JSON.stringify({ ledger: { command: stub.command } }));
  const viaConfig = runLedgerCommand({ TOKEN_LEDGER: undefined, TOKEN_LEDGER_CONFIG: config });
  assert.equal(viaConfig.status, 0, viaConfig.stderr);
  assert.match(viaConfig.stdout, /row-1/);

  const missing = runLedgerCommand({ TOKEN_LEDGER: join(stub.root, 'nowhere'), TOKEN_LEDGER_CONFIG: config });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /is not an executable file/);
});

test('agentkit ledger read prints the rows with the recorded commit', (t) => {
  const stub = stubLedger(t, readFileSync(FIXTURE, 'utf8'));
  const run = spawnSync(process.execPath, [...NODE_FLAGS, join(PACKAGE, 'src', 'cli.ts'), 'ledger', 'read', '--', '--since', '1 h ago'], {
    encoding: 'utf8',
    env: { ...process.env, TOKEN_LEDGER: stub.command },
  });
  assert.equal(run.status, 0, run.stderr);
  const out = JSON.parse(run.stdout);
  assert.equal(out.commit, stub.commit);
  assert.equal(out.rows.length, 2);
  assert.equal(stub.args(), '--json --since 1 h ago');
});
