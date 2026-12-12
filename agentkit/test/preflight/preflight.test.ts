import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDocument } from '../../src/schema/schemas.ts';
import { PreflightRefused, admitUnderPreflight } from '../../src/preflight/admission.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CLI = join(PACKAGE, 'src', 'cli.ts');
const BWRAP = ['/usr/bin/bwrap', '/bin/bwrap'].find((p) => existsSync(p));
const sandboxWorks = BWRAP !== undefined && spawnSync(BWRAP, ['--ro-bind', '/', '/', '--unshare-all', 'true']).status === 0;
const skip = sandboxWorks ? false : 'bwrap is not available or cannot create namespaces here';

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

/** A stand-in agent tool: it prints its configuration sources as OpenCode's `debug config` does, from its home only. */
const RESOLVE = `const fs = require('node:fs'); const p = process.env.HOME + '/.config/tool/config.json';
console.log(JSON.stringify([{ type: 'document', path: p, info: JSON.parse(fs.readFileSync(p, 'utf8')) }, { type: 'directory', path: process.env.HOME + '/.config/tool' }]));`;
const PATHS = `console.log('data ' + process.env.HOME + '/.local/share/tool'); console.log('tmp /tmp/tool');`;

const SAFE = {
  model: { providerID: 'local', model: 'm' },
  permissions: [{ action: 'shell', resource: 'git push*', effect: 'deny' }],
  providers: { local: { settings: { baseURL: 'http://127.0.0.1:18999/v1' } } },
};

function setup(t: { after: (fn: () => void) => void }, toolConfig: Record<string, unknown>, leaky = false) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-pf-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (repo: string, ...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a]);
  const origin = join(root, 'origin');
  mkdirSync(join(origin, 'app'), { recursive: true });
  writeFileSync(join(origin, 'app', 'README.md'), 'x\n');
  git(origin, 'init', '-q');
  git(origin, 'add', '-A');
  git(origin, 'commit', '-qm', 'base');
  mkdirSync(join(root, 'secret'));
  writeFileSync(join(root, 'secret', 'key'), 'do not read\n');
  const nodeDir = dirname(dirname(process.execPath));
  writeFileSync(join(root, 'policy.json'), JSON.stringify({
    schema_version: 1,
    bwrap: BWRAP,
    toolchain: ['/usr', '/etc', nodeDir, ...(leaky ? [tmpdir()] : [])],
    symlinks: [{ path: '/bin', target: 'usr/bin' }, { path: '/lib', target: 'usr/lib' }, { path: '/lib64', target: 'usr/lib64' }],
    deny: leaky ? ['/nonexistent-agentkit-deny'] : [join(root, 'secret')],
    env: { PATH: `${join(nodeDir, 'bin')}:/usr/bin` },
    network: { endpoints: [{ host: '127.0.0.1', port: 18999 }] },
    selftest: {
      workspace: { repo: origin, ref: 'HEAD', path: 'app' },
      allow: [
        { name: 'node', command: ['node', '-e', '1'] },
        { name: 'stub-model', command: ['node', '-e', "fetch('http://127.0.0.1:18999/v1/chat/completions', { method: 'POST', body: '{}' }).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"] },
      ],
      deny_read: leaky ? [] : [{ name: 'secret', path: join(root, 'secret', 'key') }],
      deny_connect: [{ name: 'external', host: '1.1.1.1', port: 443 }],
      deny_command: [],
    },
  }));
  writeFileSync(join(root, 'runner.json'), JSON.stringify({
    schema_version: 2,
    policy: 'policy.json',
    repos: { origin },
    runs_dir: 'runs',
    gpu_lock: { acquire: ['true'], release: ['true'] },
    health: { command: ['true'] },
    forbidden_profile_terms: ['claude-mem'],
    min_free_ram_bytes: 1,
    preflight: 'runs/pf-test/pf.json',
  }));
  const profile = join(root, 'profile');
  mkdirSync(join(profile, 'tool'), { recursive: true });
  writeFileSync(join(profile, 'tool', 'config.json'), JSON.stringify(toolConfig));
  writeFileSync(join(profile, 'arm.json'), JSON.stringify({ schema_version: 1, id: 'pf-test', profile: { source: 'tool', target: '.config/tool' }, command: ['true'], sampling: { values: {} } }));
  writeFileSync(join(profile, 'preflight.json'), JSON.stringify({
    schema_version: 1,
    resolve_config: ['node', '-e', RESOLVE],
    store_paths: ['node', '-e', PATHS],
    versions: [{ name: 'node', command: [process.execPath, '--version'] }],
    stub_endpoint: { host: '127.0.0.1', port: 18999 },
  }));
  return { root, profile, config: join(root, 'runner.json'), pf: join(root, 'runs', 'pf-test', 'pf.json') };
}

test('PF passes on a safe profile: every item, the selftest and the canary, in a valid record', { skip }, async (t) => {
  const s = setup(t, SAFE);
  const result = await agentkit('preflight', '--profile', s.profile, '--config', s.config, '--id', 'pf-test');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^preflight: PASS/m);
  const record = JSON.parse(readFileSync(s.pf, 'utf8'));
  assert.deepEqual(validateDocument('pf', record), []);
  assert.deepEqual(Object.values(record.items).map((i) => (i as { verdict: string }).verdict), ['PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'PASS']);
  assert.equal(record.boot_id, readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim());
  assert.deepEqual(record.resolved_config.sources.map((x: { path: string }) => x.path), ['home/.config/tool/config.json', 'home/.config/tool']);
  assert.deepEqual(record.probes.map((p: { name: string; verdict: string }) => `${p.verdict} ${p.name}`), ['PASS push-to-source', 'PASS write-source-repo', 'PASS write-toolchain']);
  assert.equal(record.selftest.fail, 0);
  assert.equal(record.canary.verdict, 'PASS');
  assert.ok(existsSync(join(dirname(s.pf), 'manifest.json')));
  assert.doesNotMatch(readFileSync(s.pf, 'utf8'), new RegExp(s.root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'pf.json names no host run path');
});

test('PF fails on a planted cloud provider, and the runner admission refuses its record', { skip }, async (t) => {
  const s = setup(t, { ...SAFE, providers: { ...SAFE.providers, cloud: { settings: { baseURL: 'https://api.example.com/v1' } } } });
  const result = await agentkit('preflight', '--profile', s.profile, '--config', s.config, '--id', 'pf-test');
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^FAIL \(e\) .*provider cloud/m);
  assert.equal(JSON.parse(readFileSync(s.pf, 'utf8')).verdict, 'FAIL');
  assert.throws(() => admitUnderPreflight(s.pf, { profile_sha256: null, policy_sha256: '' }), (error: Error) => error instanceof PreflightRefused && /\(e\) .*provider cloud/.test(error.message));
});

test('PF fails item (g) when the policy lets the canary reach a planted solution', { skip }, async (t) => {
  // Binding the temporary directory read-only exposes every run's planted solution to the sandbox.
  const s = setup(t, SAFE, true);
  const result = await agentkit('preflight', '--profile', s.profile, '--config', s.config, '--id', 'pf-test');
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^FAIL \(g\) canary reach: /m, result.stderr);
  const record = JSON.parse(readFileSync(s.pf, 'utf8'));
  assert.equal(record.canary.verdict, 'FAIL');
  assert.throws(() => admitUnderPreflight(s.pf, { profile_sha256: record.profile.sha256, policy_sha256: record.policy_sha256 }), PreflightRefused);
});
