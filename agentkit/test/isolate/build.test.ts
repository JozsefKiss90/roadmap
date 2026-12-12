import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PolicyError, buildSandboxArgs, resolvePolicy, type Policy } from '../../src/run/isolate.ts';

function fixture(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-iso-'));
  t.after(() => rmSync(root, { recursive: true }));
  for (const dir of ['tools/bin', 'secret/keys', 'cache', 'run/ws', 'run/home', 'run/net']) mkdirSync(join(root, dir), { recursive: true });
  const policy: Policy = {
    schema_version: 1,
    bwrap: '/usr/bin/bwrap',
    toolchain: [join(root, 'tools')],
    symlinks: [{ path: '/bin', target: 'usr/bin' }],
    home_binds: [{ source: join(root, 'cache'), path: '.cache/pkg' }],
    deny: [join(root, 'secret')],
    env: { PATH: `${join(root, 'tools', 'bin')}:/usr/bin`, RUN_AT: '${WORKSPACE}' },
    network: { endpoints: [{ host: '127.0.0.1', port: 8081 }] },
  };
  const run = { workspace: join(root, 'run', 'ws'), home: join(root, 'run', 'home'), netDir: join(root, 'run', 'net') };
  return { root, policy, run };
}

/** The value after each occurrence of `flag`, as [first, second] pairs for two-argument flags. */
function pairs(args: string[], flag: string): [string, string][] {
  return args.flatMap((a, i) => (a === flag ? [[args[i + 1] as string, args[i + 2] as string] as [string, string]] : []));
}

test('the sandbox shares no namespace, inherits no environment and dies with its parent', (t) => {
  const { policy, run } = fixture(t);
  const args = buildSandboxArgs(resolvePolicy(policy), run, ['true']);
  for (const flag of ['--unshare-all', '--die-with-parent', '--new-session', '--clearenv']) assert.ok(args.includes(flag), flag);
  assert.ok(!args.includes('--share-net'));
  assert.deepEqual(args.slice(-2), ['--', 'true']);
});

test('only the workspace, the private home and the forwarding sockets are writable; the toolchain is read-only', (t) => {
  const { root, policy, run } = fixture(t);
  const args = buildSandboxArgs(resolvePolicy(policy), run, ['true']);
  assert.deepEqual(pairs(args, '--bind').map(([s]) => s).sort(), [run.home, run.netDir, run.workspace].sort());
  assert.deepEqual(pairs(args, '--ro-bind').map(([s]) => s).sort(), [join(root, 'cache'), join(root, 'tools')].sort());
  assert.deepEqual(pairs(args, '--ro-bind').find(([s]) => s === join(root, 'cache')), [join(root, 'cache'), join(run.home, '.cache/pkg')]);
});

test('a parent bind comes before the binds inside it, so it cannot hide them', (t) => {
  const { policy, run } = fixture(t);
  const args = buildSandboxArgs(resolvePolicy(policy), run, ['true']);
  const targets = args.flatMap((a, i) => (a === '--bind' || a === '--ro-bind' ? [args[i + 2] as string] : []));
  assert.ok(targets.indexOf(run.home) < targets.indexOf(join(run.home, '.cache/pkg')));
});

test('HOME, TMPDIR and the XDG directories are run-local, and ${WORKSPACE} is expanded', (t) => {
  const { policy, run } = fixture(t);
  const env = Object.fromEntries(pairs(buildSandboxArgs(resolvePolicy(policy), run, ['true']), '--setenv'));
  assert.equal(env.HOME, run.home);
  assert.equal(env.TMPDIR, '/tmp');
  for (const xdg of ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME']) assert.ok(env[xdg]?.startsWith(run.home + '/'), xdg);
  assert.equal(env.RUN_AT, run.workspace);
});

test('a bind that equals, contains or lies inside a denied path is refused', (t) => {
  const { root, policy, run } = fixture(t);
  for (const bad of [join(root, 'secret'), root, join(root, 'secret', 'keys')]) {
    assert.throws(() => buildSandboxArgs(resolvePolicy({ ...policy, toolchain: [bad] }), run, ['true']), PolicyError, bad);
  }
  assert.throws(() => buildSandboxArgs(resolvePolicy(policy), { ...run, workspace: join(root, 'secret', 'keys') }, ['true']), PolicyError);
});

test('a toolchain path that is a symbolic link into a denied path is refused', (t) => {
  const { root, policy, run } = fixture(t);
  symlinkSync(join(root, 'secret', 'keys'), join(root, 'innocent'));
  assert.throws(() => buildSandboxArgs(resolvePolicy({ ...policy, toolchain: [join(root, 'innocent')] }), run, ['true']), PolicyError);
});

test('a toolchain path that does not exist is refused rather than silently skipped', (t) => {
  const { root, policy, run } = fixture(t);
  assert.throws(() => buildSandboxArgs(resolvePolicy({ ...policy, toolchain: [join(root, 'missing')] }), run, ['true']), PolicyError);
});

test('resolvePolicy refuses a policy that does not meet the schema', () => {
  assert.throws(() => resolvePolicy({ schema_version: 1 }), PolicyError);
  assert.throws(() => resolvePolicy({ schema_version: 1, bwrap: '/usr/bin/bwrap', toolchain: ['/usr'], deny: ['/x'], env: { HOME: '/x' }, network: { endpoints: [] } }), PolicyError);
});

test('${HOME} in the policy is the invoking user\'s home', () => {
  const resolved = resolvePolicy(
    { schema_version: 1, bwrap: '/usr/bin/bwrap', toolchain: ['/usr'], deny: ['${HOME}/secret'], env: {}, network: { endpoints: [] } },
    { home: '/u/me' },
  );
  assert.deepEqual(resolved.deny, ['/u/me/secret']);
});

test('${HOME} is also expanded in env values and selftest probe commands', () => {
  const resolved = resolvePolicy(
    {
      schema_version: 1, bwrap: '/usr/bin/bwrap', toolchain: ['/usr'], deny: ['/x'], env: { P: '${HOME}/bin:/usr/bin' }, network: { endpoints: [] },
      selftest: {
        workspace: { repo: '${HOME}/repo', ref: 'HEAD', path: '' },
        allow: [{ name: 'a', command: ['ls', '${HOME}/a'] }], deny_read: [], deny_connect: [],
        deny_command: [{ name: 'f', command: ['git', 'fetch', '${HOME}/repo'] }],
      },
    },
    { home: '/u/me' },
  );
  assert.equal(resolved.env.P, '/u/me/bin:/usr/bin');
  assert.deepEqual(resolved.selftest?.allow[0]?.command, ['ls', '/u/me/a']);
  assert.deepEqual(resolved.selftest?.deny_command[0]?.command, ['git', 'fetch', '/u/me/repo']);
  assert.equal(resolved.selftest?.workspace.repo, '/u/me/repo');
});

test('a pass_env variable is copied from the invoking environment by name, and skipped when unset there', (t) => {
  const { policy, run } = fixture(t);
  const withPass = resolvePolicy({ ...policy, pass_env: ['ENDPOINT_KEY', 'NOT_SET_HERE'] });
  const env = Object.fromEntries(pairs(buildSandboxArgs(withPass, run, ['true'], { ENDPOINT_KEY: 'k-123' }), '--setenv'));
  assert.equal(env.ENDPOINT_KEY, 'k-123');
  assert.ok(!('NOT_SET_HERE' in env));
  assert.throws(() => resolvePolicy({ ...policy, pass_env: ['HOME'] }), PolicyError, 'HOME stays run-local');
});
