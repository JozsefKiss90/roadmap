// Offline diagnostics only. This module cannot authorise or dispatch an experiment.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditLayout, inventory, physical, unchanged, within } from './inventory.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\/$/, '');
const protectedRoots = [
  join(root, '.scratch/holographic-galaxy-panel'),
  join(root, '.scratch/jarvis-network-panel-design/prototype'),
];
const env = { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' };
const run = (command, args, extra = {}) => {
  const result = spawnSync(command, args, { env, encoding: 'utf8', timeout: 10000, maxBuffer: 1024 * 1024, ...extra });
  return { command: [command, ...args], status: result.status, signal: result.signal,
    error: result.error?.code ?? null, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
};
export const passed = result => result.status === 0 && !result.error && !result.signal;

export function probeSandbox() {
  const mounts = ['--ro-bind', '/usr', '/usr', '--symlink', 'usr/bin', '/bin',
    '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib64', '/lib64'];
  const common = ['--die-with-parent', '--new-session', '--clearenv', ...mounts, '--', '/usr/bin/true'];
  const version = run('/usr/bin/bwrap', ['--version']);
  const namespaces = run('/usr/bin/bwrap', ['--unshare-all', ...common]);
  // Diagnostic comparison only, never a fallback execution policy.
  const withoutNetwork = run('/usr/bin/bwrap', ['--unshare-user', '--unshare-pid', '--unshare-ipc', '--unshare-uts', ...common]);
  const host = Object.fromEntries([
    '/proc/sys/kernel/unprivileged_userns_clone',
    '/proc/sys/kernel/apparmor_restrict_unprivileged_userns',
    '/proc/sys/user/max_user_namespaces',
    '/proc/sys/kernel/random/boot_id',
    '/proc/self/attr/current',
  ].map(path => {
    try { return [path, readFileSync(path, 'utf8').trim()]; } catch { return [path, 'unavailable']; }
  }));
  return { status: passed(namespaces) ? 'prerequisite-only' : 'blocked',
    version, namespaces, withoutNetwork, host,
    note: 'Namespace startup alone is not the policy selftest, PF, or permission to run.' };
}

function frozen() {
  const result = run('/usr/bin/sha256sum',
    ['-c', '--quiet', '../../jarvis-network-panel-design/original-prototype.sha256'],
    { cwd: join(root, '.scratch/agentic-os-observability/prototype') });
  return { ...result, verdict: passed(result) ? 'pass' : 'blocked' };
}

export async function audit() {
  const before = protectedRoots.map(inventory);
  const originalBefore = frozen();
  const sandbox = probeSandbox();
  let pins;
  try {
    const { verify } = await import('../jlcp/profile.mjs');
    pins = { status: 'pass', fingerprint: await verify() };
  } catch {
    pins = { status: 'blocked', reason: 'profile/tool pin verification failed; no pins refreshed' };
  }
  const bases = ['57b5043', '1759878'].map(ref => {
    const result = run('/usr/bin/git', ['rev-parse', '--verify', `${ref}^{commit}`], { cwd: root });
    return { ref, ...result, statusName: passed(result) ? 'resolved-only' : 'blocked' };
  });
  const after = protectedRoots.map(inventory);
  let integrity = 'pass';
  try { unchanged(before, after); } catch { integrity = 'blocked'; }
  const originalAfter = frozen();
  const pending = [
    'Complete spec section 5 matrix with no skipped critical sandbox cases',
    'Audit historical task tree, graph contents and solution leakage; seal reviewed packets',
    'Review external clone, private HOME, sibling denial and effective policy for the selected experiment',
    'Freeze campaign revision, sampling, cache, packets, evaluators and finite all-inclusive budgets with owner',
    'Fresh same-boot PF, authenticated provider, active MTP, browser exclusion and lease cleanup',
    'Demonstrate D durable review pause/resume and exact-candidate approval before 05',
    'Separately review unseen task and adapter before E',
  ];
  const blocked = sandbox.status === 'blocked' || pins.status === 'blocked' || integrity !== 'pass' ||
    originalBefore.verdict !== 'pass' || originalAfter.verdict !== 'pass' || bases.some(b => b.statusName === 'blocked');
  return { version: 1, kind: 'offline-readiness-not-admission', created: new Date().toISOString(),
    root, harness: inventory(dirname(fileURLToPath(import.meta.url))),
    controllerRevision: run('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: root }),
    verdict: blocked ? 'blocked' : 'pending', liveAuthorised: false, sandbox, pins, bases,
    protection: { status: integrity, before, after, originalBefore, originalAfter }, pending };
}

function writeEvidence(file, data) {
  const destination = physical(resolve(file));
  if (within(destination, root) || protectedRoots.some(path => within(destination, path))) {
    throw new Error('evidence must be outside the controller checkout');
  }
  mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
  writeFileSync(destination, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return destination;
}

export async function main([command, file, extra]) {
  if (!file || extra) throw new Error('expected audit OUTPUT | snapshot OUTPUT | verify SNAPSHOT | layout INPUT');
  if (command === 'audit') {
    const report = await audit();
    console.log(report.verdict, writeEvidence(file, report));
    return report.verdict === 'blocked' ? 1 : 2;
  }
  if (command === 'snapshot') {
    const original = frozen();
    if (original.verdict !== 'pass') throw new Error('frozen original verification failed');
    console.log(writeEvidence(file, { version: 1, root, inventories: protectedRoots.map(inventory), original }));
    return 0;
  }
  if (command === 'verify') {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (saved.version !== 1 || saved.root !== root || saved.original.verdict !== 'pass') throw new Error('invalid protection evidence');
    unchanged(saved.inventories, protectedRoots.map(inventory));
    if (frozen().verdict !== 'pass') throw new Error('frozen original changed');
    console.log('protected inventories and frozen original unchanged');
    return 0;
  }
  if (command === 'layout') {
    const input = JSON.parse(readFileSync(file, 'utf8'));
    console.log(JSON.stringify(auditLayout({ ...input, controller: root, protectedRoots })));
    return 0;
  }
  throw new Error('unknown readiness command');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
