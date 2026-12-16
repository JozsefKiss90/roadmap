// Offline rehearsal of A's historical inputs. No controller invocation, GPU or provider.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClone } from '../../../agentkit/src/run/clone.ts';
import { buildSandboxArgs } from '../../../agentkit/src/run/isolate.ts';
import { loadRunnerConfig } from '../../../agentkit/src/run/runner.ts';
import { commandStdout, installRelay, runSandboxed } from '../../../agentkit/src/run/sandbox.ts';
import { binding } from '../jlcp/controller.mjs';
import { effective } from '../jlcp/dispatch.mjs';
import { compile } from '../jlcp/packet.mjs';
import { check, child, configPath, git, hash, json, mutation, pins, root, verify } from '../jlcp/profile.mjs';
import { auditLayout, physical, within } from './inventory.mjs';
import { main as protect, probeSandbox } from './readiness.mjs';

const base = '57b50432d42946e838a9146d7e841a69ac04a9eb';
const fingerprint = '37359b1ef58aac4693319b71e16c114835e7e4b6b721a0b3d25a54c6ddfe3ba0';
const graphTree = '0843f40e57a26ea7c25f0ad61434853c7a7f7a67';
const digest = value => hash(JSON.stringify(value));

export function packetSeal(packet) {
  const { task, instructions } = packet;
  const { taskDigest, allowed, protected: protectedFiles } = binding(task);
  check(task.base_commit === base && taskDigest === '344a66fe6251a674525a9e089424abc8c351d39e53d50bce5abe8dc6fa90f92e',
    'A packet changed');
  check(instructions === git('show', `${base}:AGENTS.md`) && task.prompt.startsWith(instructions) &&
    task.prompt.includes(base) && task.acceptance_criteria.every(c => task.prompt.includes(c.text)), 'instruction or predicate drift');
  check(!packet.ranges.length && allowed.length === 4 && Object.keys(protectedFiles).length === 7, 'scope drift');
  return { taskDigest, evaluator: digest(task.evaluator), prompt: hash(task.prompt), instructions: hash(instructions),
    allowed, protectedFiles, predicates: digest(task.acceptance_criteria) };
}

export function auditGraph(workspace, paths) {
  const graph = json(join(workspace, 'graphify-out/graph.json'));
  check(/^[0-9a-f]{40}$/.test(graph.built_at_commit), 'missing graph provenance');
  git('merge-base', '--is-ancestor', graph.built_at_commit, base);
  const missing = [...new Set(graph.nodes.map(n => n.source_file).filter(p => !paths.has(p)))].sort();
  // Reviewed historical external module labels, fixture and design-document references.
  const known = ['', 'node:module', 'node:child_process', 'dependency-cruiser', 'playwright', 'notes/b.ts',
    '.scratch/jarvis-network-panel-design/JARVIS — Network Panel Visual Redesign.md'];
  check(missing.every(p => known.includes(p)), 'unreviewed graph source');
  const references = [];
  for (const path of paths) {
    if (!path.startsWith('graphify-out/')) continue;
    check(!/embeddings?|\.(?:npy|npz|faiss|sqlite|db)$/i.test(path), 'opaque graph index');
    const text = readFileSync(join(workspace, path), 'utf8');
    check(!/"embeddings?"\s*:\s*\[|l3RezBipyramid|7a3676d/i.test(text), 'possible graph solution');
    if (/bipyramidParticles/i.test(text)) {
      // The stage-02 brief names the already sealed sampler, not the renderer.
      check(path.endsWith('/1b8c4fd6a541fbfe5621a765720d7fc6dac700494e0f263e0683efdd163d9094.json') &&
        text.includes('issues/02.brief.md'), 'unreviewed sampler reference');
    }
    if (!/l3-rez-bipyramid/i.test(text)) continue;
    check(path.startsWith('graphify-out/cache/ast/'), 'unexpected graph reference');
    const sources = [...new Set([...text.matchAll(/"source_file"\s*:\s*"([^"]+)"/g)].map(m => m[1]))];
    check(sources.length === 1 && paths.has(sources[0]) &&
      /^\.scratch\/rez-luminous-bipyramid\/issues\/.*\.md$/.test(sources[0]), 'unbound cache reference');
    references.push({ path, source: sources[0], sha256: hash(text) });
  }
  check(references.length === 7, 'historical cache drift');
  return { tree: graphTree, builtAt: graph.built_at_commit, missing, references };
}

function historical(workspace, seal) {
  check(git('rev-parse', `${base}:graphify-out`) === graphTree, 'graph tree changed');
  const entries = git('ls-tree', '-rz', base).split('\0').filter(Boolean);
  const paths = new Set();
  for (const entry of entries) {
    const [meta, path] = entry.split('\t');
    check(/^100(644|755) blob /.test(meta) && !/\.(patch|diff)$|(^|\/)\.env(\.|$)/.test(path), 'unreviewed historical entry');
    paths.add(path);
  }
  const sampler = `${mutation.prototype}/src/assets/l3-rez-bipyramid/bipyramid.ts`;
  check(seal.protectedFiles[sampler] && [...paths].every(p => !p.includes('l3-rez-bipyramid') || p === sampler),
    'unexpected REZ implementation');
  makeClone(root, base, workspace);
  const local = (...args) => execFileSync('git', args, { cwd: workspace, encoding: 'utf8' }).trim();
  check(!local('remote') && local('rev-list', '--all', '--count') === '1', 'clone history exposed');
  // Compare Git objects, including files ignored by the clone's initial git add.
  local('add', '--force', '--all');
  const tree = local('write-tree');
  check(tree === git('rev-parse', `${base}^{tree}`), 'archive differs from historical tree');
  for (const [path, sha] of Object.entries(seal.protectedFiles)) {
    check(hash(readFileSync(join(workspace, path))) === sha, 'historical seal changed');
  }
  return { tree, entries: paths.size, graph: auditGraph(workspace, paths) };
}

async function rehearse(dir, evidence, report) {
  const workspace = join(dir, 'workspace'), home = join(dir, 'home'), netDir = join(dir, 'net');
  for (const path of [workspace, home, netDir]) mkdirSync(path);
  const config = loadRunnerConfig(join(child, 'runner.json'));
  const relay = installRelay(dir);
  const paths = { workspace, home, netDir };
  // Build the real mount plan without ever passing the operator's environment.
  const args = buildSandboxArgs(config.policy, { ...paths, extraReadOnly: [relay] }, ['true'], {});
  const readOnlySources = args.flatMap((arg, i) => arg === '--ro-bind' ? [args[i + 1]] : []);
  const writable = args.flatMap((arg, i) => arg === '--bind' ? [args[i + 1]] : []);
  check(writable.length === 3 && Object.values(paths).every(p => writable.includes(p)), 'unexpected writable mount');
  const siblings = [join(dir, 'sibling')];
  mkdirSync(siblings[0]);
  writeFileSync(join(siblings[0], 'marker'), 'private');
  auditLayout({ controller: root, workspace, home, evidence, siblings, readOnlySources,
    protectedRoots: [join(root, '.scratch/holographic-galaxy-panel'), join(root, mutation.prototype)] });
  report.mounts = { readOnlyCount: readOnlySources.length, writable: Object.keys(paths), status: 'static-only' };
  report.history = historical(workspace, report.packet);
  report.sandbox = probeSandbox();
  check(report.sandbox.status !== 'blocked', 'namespace startup failed');
  cpSync(join(child, 'home'), home, { recursive: true });
  const policy = { ...config.policy, pass_env: [], network: { endpoints: [] },
    env: { ...config.policy.env, LLAMA_API_KEY: 'offline-stub' } };
  const run = async (label, command, timeoutSeconds = 90) => {
    const start = Date.now();
    const result = await runSandboxed(policy, { home, workspace }, relay, command, { timeoutSeconds });
    report.probes.push({ label, status: result.status, timedOut: result.timedOut, ms: Date.now() - start });
    check(result.status === 0 && !result.timedOut, `offline sandbox failed: ${label}`);
    return commandStdout(result);
  };
  await run('private mounts', ['node', '-e', `const fs=require('node:fs');
    if (process.env.HOME!==${JSON.stringify(home)} || process.cwd()!==${JSON.stringify(workspace)} ||
      process.argv.slice(1).some(p=>fs.existsSync(p))) process.exit(1)`, root, evidence, ...siblings]);
  const deps = config.indexers.find(i => i.name === 'deps');
  await run('offline dependencies', deps.command, deps.timeout_seconds);
  report.config = effective(JSON.parse(await run('config', ['opencode', 'debug', 'config', '--standalone'])), home);
  const output = await run('graph query', ['graphify', 'query', 'factory', '--budget', '300']);
  check(output.trim() && !/l3RezBipyramid|l3-rez-bipyramid/i.test(output), 'unexpected graph output');
  await run('typecheck reserve', ['jlcp-typecheck'], pins().reserve.seconds);
}

async function main() {
  process.umask(0o077);
  const parent = join(homedir(), '.local/state/token-optimisation/jlcp');
  check(physical(parent) === parent && !within(parent, resolve(root)), 'unsafe evidence root');
  mkdirSync(parent, { recursive: true });
  const evidence = mkdtempSync(join(parent, 'a-readiness-'));
  const snapshot = join(evidence, 'before.json');
  const report = { kind: 'offline-A-only', liveAuthorised: false, base, verdict: 'blocked', probes: [] };
  console.log(evidence);
  await protect(['snapshot', snapshot]);
  let dir;
  try {
    check(await verify() === fingerprint, 'profile drift');
    report.profile = fingerprint;
    report.controller = git('log', '-1', '--format=%H', '--', 'TO/practical/jlcp');
    report.packet = packetSeal(compile('03', base, 'A'));
    report.settings = { stage: pins().stages['03'], reserve: pins().reserve, contextGuard: pins().contextGuard,
      evaluatorSeconds: pins().evaluatorSeconds, cache: 'session_switch',
      sampling: json(join(child, configPath)).providers['local-qwen38'].models['qwen38-27b'].body };
    check(physical('/tmp/opencode') === '/tmp/opencode', 'unsafe temporary root');
    dir = mkdtempSync('/tmp/opencode/jlcp-A-offline-');
    await rehearse(dir, evidence, report);
    report.verdict = 'offline-only';
  } catch (error) {
    report.reason = /^[a-zA-Z0-9 ,:.-]{1,120}$/.test(error.message) ? error.message : 'offline audit error';
    process.exitCode = 1;
  } finally {
    try {
      if (dir) rmSync(dir, { recursive: true, force: true });
      await protect(['verify', snapshot]);
      report.protection = 'unchanged';
    } catch {
      report.verdict = 'blocked';
      report.protection = 'cleanup or integrity check failed';
      process.exitCode = 1;
    }
    writeFileSync(join(evidence, 'report.json'), JSON.stringify(report, null, 2), { flag: 'wx' });
    console.log(report.verdict, report.reason ?? '', report.protection);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
