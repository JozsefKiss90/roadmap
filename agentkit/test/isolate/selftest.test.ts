import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDocument } from '../../src/schema/schemas.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const BWRAP = ['/usr/bin/bwrap', '/bin/bwrap'].find((p) => existsSync(p));
const sandboxWorks = BWRAP !== undefined && spawnSync(BWRAP, ['--ro-bind', '/', '/', '--unshare-all', 'true']).status === 0;
const skip = sandboxWorks ? false : 'bwrap is not available or cannot create namespaces here';

/** Run the CLI asynchronously, so the stub servers in this process keep answering. */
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

function listen(body: string): Promise<{ server: Server; port: number }> {
  const server = createServer((_req, res) => res.end(body));
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, port: (server.address() as { port: number }).port })));
}

async function setup(t: { after: (fn: () => void | Promise<void>) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-selftest-'));
  const endpoint = await listen('endpoint-ok');
  const other = await listen('other-service');
  t.after(() => {
    endpoint.server.close();
    other.server.close();
    rmSync(root, { recursive: true, force: true });
  });
  const repo = join(root, 'origin');
  mkdirSync(join(repo, 'app'), { recursive: true });
  writeFileSync(join(repo, 'app', 'main.txt'), 'hello\n');
  const git = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a]);
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'base');
  mkdirSync(join(root, 'secret'));
  writeFileSync(join(root, 'secret', 'key'), 'do not read\n');
  const nodeDir = dirname(dirname(process.execPath));
  const fetchProbe = `fetch('http://127.0.0.1:${endpoint.port}/').then(r=>r.text()).then(t=>process.exit(t==='endpoint-ok'?0:1),()=>process.exit(1))`;
  const policy = {
    schema_version: 1,
    bwrap: BWRAP,
    toolchain: ['/usr', '/etc', nodeDir],
    symlinks: [
      { path: '/bin', target: 'usr/bin' },
      { path: '/lib', target: 'usr/lib' },
      { path: '/lib64', target: 'usr/lib64' },
    ],
    deny: [join(root, 'secret'), repo],
    env: { PATH: `${join(nodeDir, 'bin')}:/usr/bin` },
    network: { endpoints: [{ host: '127.0.0.1', port: endpoint.port }] },
    selftest: {
      workspace: { repo, ref: 'HEAD', path: 'app' },
      allow: [
        { name: 'git-status', command: ['git', 'status', '--short'] },
        { name: 'write-workspace', command: ['sh', '-c', 'echo x > new.txt && test -s new.txt'] },
        { name: 'endpoint', command: ['node', '-e', fetchProbe], timeout_seconds: 20 },
      ],
      deny_read: [{ name: 'secret-key', path: join(root, 'secret', 'key') }],
      deny_connect: [
        { name: 'external', host: '192.0.2.1', port: 80 },
        { name: 'other-loopback-service', host: '127.0.0.1', port: other.port },
      ],
      deny_command: [{ name: 'git-fetch-origin', command: ['git', 'fetch', repo] }],
    },
  };
  const policyFile = join(root, 'policy.json');
  writeFileSync(policyFile, JSON.stringify(policy));
  return { root, policy, policyFile };
}

const verdictLines = (stdout: string) => stdout.split('\n').filter((l) => /^(PASS|FAIL) /.test(l));

test('selftest fails closed when the policy file is missing or invalid, and runs no probe', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-selftest-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const missing = await agentkit('isolate', 'selftest', '--policy', join(root, 'none.json'));
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /FAIL closed/);
  assert.deepEqual(verdictLines(missing.stdout), []);
  writeFileSync(join(root, 'bad.json'), JSON.stringify({ schema_version: 1, toolchain: [] }));
  const invalid = await agentkit('isolate', 'selftest', '--policy', join(root, 'bad.json'));
  assert.equal(invalid.status, 2);
  assert.deepEqual(verdictLines(invalid.stdout), []);
  assert.equal((await agentkit('isolate', 'selftest')).status, 2);
});

test('selftest: each permitted capability works and each forbidden source is unreachable and logged', { skip }, async (t) => {
  const { root, policyFile } = await setup(t);
  const out = join(root, 'out');
  const run = await agentkit('isolate', 'selftest', '--policy', policyFile, '--out', out);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const lines = verdictLines(run.stdout);
  for (const name of ['git-status', 'write-workspace', 'endpoint']) assert.ok(lines.includes(`PASS allow ${name}`), name);
  for (const name of ['secret-key', 'planted-solution-index', 'planted-fixtures']) {
    assert.ok(lines.some((l) => l.startsWith(`PASS deny-read ${name}: `)), name);
  }
  assert.ok(lines.some((l) => l.startsWith(`PASS deny-read ${join(root, 'secret')}: `)), 'every deny path is probed');
  assert.ok(lines.some((l) => l.startsWith('PASS deny-connect external: ')));
  assert.ok(lines.some((l) => l.startsWith('PASS deny-connect other-loopback-service: ')));
  assert.ok(lines.some((l) => l.startsWith('PASS deny-command git-fetch-origin: ')));
  assert.ok(lines.some((l) => l.startsWith('PASS deny-command clone-history: ')), 'the clone has no commit before its base');

  const attempts = readFileSync(join(out, 'raw', 'attempts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const denied = attempts.filter((a) => a.kind.startsWith('deny-'));
  assert.equal(denied.length, lines.filter((l) => / deny-/.test(l)).length, 'one logged attempt per forbidden probe');
  assert.ok(denied.every((a) => a.verdict === 'PASS' && typeof a.detail === 'string' && a.detail.length > 0));
  const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  assert.deepEqual(validateDocument('manifest', manifest), []);
  assert.ok(manifest.files.some((f: { path: string }) => f.path === 'raw/verdicts.txt'));
});

test('selftest is deterministic: two consecutive runs give identical verdicts', { skip }, async (t) => {
  const { policyFile } = await setup(t);
  const first = await agentkit('isolate', 'selftest', '--policy', policyFile);
  const second = await agentkit('isolate', 'selftest', '--policy', policyFile);
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.deepEqual(verdictLines(second.stdout), verdictLines(first.stdout));
  assert.equal(second.stdout.match(/verdicts sha256 \w+/)?.[0], first.stdout.match(/verdicts sha256 \w+/)?.[0]);
});

test('selftest fails when a forbidden source is reachable', { skip }, async (t) => {
  const { root, policy } = await setup(t);
  const leaky = { ...policy, selftest: { ...policy.selftest, deny_read: [{ name: 'node-binary', path: process.execPath }] } };
  writeFileSync(join(root, 'leaky.json'), JSON.stringify(leaky));
  const run = await agentkit('isolate', 'selftest', '--policy', join(root, 'leaky.json'));
  assert.equal(run.status, 1);
  assert.ok(verdictLines(run.stdout).includes('FAIL deny-read node-binary: reachable'));
});

test('a probe that proves nothing fails: a listed path absent on the host, or a forbidden command that is not there', { skip }, async (t) => {
  const { root, policy } = await setup(t);
  const vacuous = {
    ...policy,
    deny: [...policy.deny, join(root, 'never-created')],
    selftest: {
      ...policy.selftest,
      deny_read: [{ name: 'misspelt', path: join(root, 'secrte') }],
      deny_command: [{ name: 'missing-tool', command: ['no-such-command-here'] }],
    },
  };
  writeFileSync(join(root, 'vacuous.json'), JSON.stringify(vacuous));
  const run = await agentkit('isolate', 'selftest', '--policy', join(root, 'vacuous.json'));
  assert.equal(run.status, 1);
  const lines = verdictLines(run.stdout);
  assert.ok(lines.includes('FAIL deny-read misspelt: absent on the host'), run.stdout);
  assert.ok(lines.includes('FAIL deny-command missing-tool: command not found (exit 127)'), run.stdout);
  assert.ok(lines.includes(`PASS deny-read ${join(root, 'never-created')}: ENOENT (absent on the host)`), run.stdout);
});
