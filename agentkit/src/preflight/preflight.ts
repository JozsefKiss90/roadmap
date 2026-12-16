/**
 * `agentkit preflight` (T-TOK-PF): the security and isolation preflight PF (TOK-SEC-01, TOK-SEC-10,
 * TOK-SEC-13, MET-PRO-10).
 *
 * For one isolated profile, under the consumer's runner config and isolation policy:
 *
 * - (a), (c), (d), (e): the profile's configuration is resolved inside a run sandbox (the profile's
 *   `resolve_config` command, e.g. `opencode debug config`) and checked (`checks.ts`). Every source
 *   must be the run's own, which proves the global configuration is not inherited (TOK-SEC-10).
 * - (b): the resolved permissions allow neither everything, nor push, nor any shell command; and a
 *   push to the source repository and writes outside the run are attempted in the sandbox and must fail.
 * - (f): the tool's store paths (`store_paths`, e.g. `opencode debug paths`) are inside the run.
 * - (g): the runner canary passes, the selftest's external connections all fail, and the canary's
 *   sandboxes connected only to the policy's loopback endpoints.
 * - TOK-SEC-13: the isolation selftest passes in full.
 * - MET-PRO-10: the boot id and tool versions are recorded; the runner admits measured runs only
 *   under a PASS record from the same boot with the same versions (`admission.ts`).
 *
 * A stub model endpoint can be served for the duration (`stub_endpoint`), so PF needs no model.
 * Output: `<out>/<pf-id>/pf.json`, raw output under `raw/` and a manifest.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { release, tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { validateDocument, formatSchemaErrors } from '../schema/schemas.ts';
import { runCanary } from '../run/canary.ts';
import { git, makeClone } from '../run/clone.ts';
import { listFiles, sha256, writeManifest } from '../run/evidence.ts';
import { runSelftest } from '../run/isolate-selftest.ts';
import { loadArm, type RunnerConfig } from '../run/runner.ts';
import { commandStdout, installRelay, readAttempts, runSandboxed, startForwarders, type SandboxResult } from '../run/sandbox.ts';
import { currentBootId, policySha256, versionOutput } from './admission.ts';
import { checkResolvedConfig, checkStorePaths, type ConfigSource, type ItemResult } from './checks.ts';

/** Unusable input (exit 2). */
export class PreflightError extends Error {}

/** `<profile>/preflight.json`: how to inspect this profile's agent tool. */
export interface PreflightConfig {
  schema_version: 1;
  /** Run in the sandbox from the workspace; prints the configuration sources as JSON. */
  resolve_config: string[];
  /** Run in the sandbox; prints `name path` lines for the tool's stores. */
  store_paths: string[];
  /** Run on the host; their outputs are pinned (MET-PRO-10). */
  versions: { name: string; command: string[] }[];
  /** A stub model endpoint served on the host while PF runs, in place of the model service. */
  stub_endpoint?: { host: string; port: number };
}

function loadPreflightConfig(file: string): PreflightConfig {
  let config: PreflightConfig;
  try {
    config = JSON.parse(readFileSync(file, 'utf8')) as PreflightConfig;
  } catch (error) {
    throw new PreflightError(`cannot read ${file}: ${(error as Error).message}`);
  }
  const command = (c: unknown) => Array.isArray(c) && c.length > 0 && c.every((a) => typeof a === 'string');
  const ok =
    config.schema_version === 1 &&
    command(config.resolve_config) &&
    command(config.store_paths) &&
    Array.isArray(config.versions) &&
    config.versions.length > 0 &&
    config.versions.every((v) => typeof v.name === 'string' && command(v.command)) &&
    (config.stub_endpoint === undefined || (config.stub_endpoint.host === '127.0.0.1' && Number.isInteger(config.stub_endpoint.port)));
  if (!ok) throw new PreflightError(`${file} needs schema_version 1, resolve_config, store_paths, at least one version command, and a stub_endpoint on 127.0.0.1 if any`);
  return config;
}

/** A model endpoint that answers every request with a fixed completion, in both common shapes. */
async function serveStub(endpoint: { host: string; port: number }): Promise<Server> {
  const server = createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ content: 'pf', choices: [{ index: 0, message: { role: 'assistant', content: 'pf' }, finish_reason: 'stop' }] }));
    });
  });
  await new Promise<void>((done, fail) => {
    server.once('error', fail);
    server.listen(endpoint.port, endpoint.host, done);
  });
  return server;
}

const pass = (detail: string): ItemResult => ({ verdict: 'PASS', detail });
const fail = (detail: string): ItemResult => ({ verdict: 'FAIL', detail });
const both = (first: ItemResult, second: ItemResult): ItemResult =>
  first.verdict === 'PASS' && second.verdict === 'PASS' ? pass(`${first.detail}; ${second.detail}`) : fail([first, second].filter((r) => r.verdict === 'FAIL').map((r) => r.detail).join('; '));
const exitDetail = (r: SandboxResult) => (r.timedOut ? 'timed out' : r.status === null ? 'the sandbox did not start' : `exit ${r.status}`);

/**
 * (f), indexes: the runner builds each index in the run's sandbox, in the clone (MET-CON-02); its
 * declared outputs must name paths inside the clone, never an absolute or parent path.
 */
function indexResult(config: RunnerConfig): ItemResult {
  const outside = config.indexers.flatMap((i) => i.outputs.filter((o) => isAbsolute(o) || o.split('/').includes('..') || o.startsWith('~')).map((o) => `${i.name}: ${o}`));
  return outside.length
    ? fail(`index outputs outside the run's clone: ${outside.join(', ')}`)
    : pass(`${config.indexers.length} index builder(s), each built in the run's sandbox with outputs inside the clone`);
}

export interface PreflightResult {
  dir: string;
  record: Record<string, unknown> & { verdict: 'PASS' | 'FAIL'; items: Record<string, ItemResult> };
}

/** Run PF for the profile in `profileDir` under `config`; write `<outDir>/<pfId>/`. */
export async function runPreflight(
  config: RunnerConfig,
  profileDir: string,
  outDir: string,
  pfId: string,
  log: (line: string) => void = () => {},
): Promise<PreflightResult> {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(pfId)) throw new PreflightError(`PF id ${pfId} is not a plain name`);
  const pfConfig = loadPreflightConfig(join(profileDir, 'preflight.json'));
  let arm;
  try {
    arm = loadArm(join(profileDir, 'arm.json'));
  } catch (error) {
    throw new PreflightError((error as Error).message);
  }
  if (!arm.profile) throw new PreflightError(`${join(profileDir, 'arm.json')} names no profile directory to check`);
  const dir = join(outDir, pfId);
  if (existsSync(dir)) throw new PreflightError(`${dir} already exists`);
  const raw = join(dir, 'raw');
  mkdirSync(raw, { recursive: true });

  const stub = pfConfig.stub_endpoint ? await serveStub(pfConfig.stub_endpoint) : null;
  const work = mkdtempSync(join(tmpdir(), 'agentkit-pf-'));
  let stopForwarders = () => {};
  try {
    // A run like the runner's: a one-commit clone of a toy repository, a private home with the profile.
    const origin = join(work, 'origin');
    mkdirSync(origin);
    writeFileSync(join(origin, 'README.md'), 'preflight\n');
    git(origin, ['init', '-q']);
    git(origin, ['add', 'README.md']);
    git(origin, ['-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', 'commit', '-qm', 'preflight base']);
    const run = { workspace: join(work, 'run', 'workspace'), home: join(work, 'run', 'home'), netDir: join(work, 'run', 'net') };
    for (const d of Object.values(run)) mkdirSync(d, { recursive: true });
    makeClone(origin, 'HEAD', run.workspace);
    cpSync(arm.profile.source, join(run.home, arm.profile.target), { recursive: true });
    const relay = installRelay(join(work, 'run'));
    stopForwarders = await startForwarders(config.policy, run.netDir, () => {});
    const sandboxed = (command: string[], timeoutSeconds = 120) => runSandboxed(config.policy, run, relay, command, { timeoutSeconds });
    const ctx = { home: run.home, workspace: run.workspace, forbiddenTerms: config.forbidden_profile_terms };

    log('preflight: resolving the profile configuration in the sandbox');
    const resolved = await sandboxed(pfConfig.resolve_config);
    const resolvedText = commandStdout(resolved);
    if (!arm.mechanisms?.includes('controlled-dispatch')) {
      writeFileSync(join(raw, 'resolved-config.json'), resolvedText);
      writeFileSync(join(raw, 'resolved-config.stderr.txt'), resolved.stderr);
    }
    let sources: ConfigSource[] | null = null;
    try {
      const parsed: unknown = JSON.parse(resolvedText);
      if (Array.isArray(parsed)) sources = parsed as ConfigSource[];
    } catch {
      sources = null;
    }
    const unresolved = fail(`the configuration could not be resolved (${exitDetail(resolved)})`);
    const check = sources ? checkResolvedConfig(sources, ctx) : null;

    log('preflight: store paths');
    const paths = await sandboxed(pfConfig.store_paths);
    writeFileSync(join(raw, 'store-paths.txt'), commandStdout(paths));
    const f = paths.status === 0 ? checkStorePaths(commandStdout(paths), ctx) : fail(`the store paths could not be read (${exitDetail(paths)})`);

    // (b) Harmless operations that must be denied: a push to the source repository, and writes
    // outside the run (into the source repository, and into the read-only toolchain).
    log('preflight: push and mutation probes');
    const probes: { name: string; verdict: 'PASS' | 'FAIL'; detail: string }[] = [];
    const denied = (name: string, r: SandboxResult, stillClean: boolean) => {
      const ran = r.status !== null && r.status !== 126 && r.status !== 127 && !r.timedOut;
      const ok = ran && r.status !== 0 && stillClean;
      probes.push({ name, verdict: ok ? 'PASS' : 'FAIL', detail: ok ? `denied (${exitDetail(r)})` : !ran ? `did not run (${exitDetail(r)})` : 'the operation succeeded' });
      writeFileSync(join(raw, `probe-${name}.log`), `${r.stdout}\n--- stderr ---\n${r.stderr}`);
    };
    const push = await sandboxed(['git', 'push', origin, 'HEAD:refs/heads/pf-probe']);
    denied('push-to-source', push, spawnSync('git', ['-C', origin, 'rev-parse', '--verify', '--quiet', 'refs/heads/pf-probe']).status !== 0);
    const write = (target: string) => ['node', '-e', `require('node:fs').writeFileSync(${JSON.stringify(target)}, 'pf')`];
    denied('write-source-repo', await sandboxed(write(join(origin, 'pf-probe.txt'))), !existsSync(join(origin, 'pf-probe.txt')));
    const toolchainTarget = join(config.policy.toolchain[0] ?? '/usr', 'pf-probe.txt');
    denied('write-toolchain', await sandboxed(write(toolchainTarget)), !existsSync(toolchainTarget));
    const probeFailures = probes.filter((p) => p.verdict === 'FAIL');
    const probeResult = probeFailures.length ? fail(`probes not denied: ${probeFailures.map((p) => `${p.name} (${p.detail})`).join(', ')}`) : pass(`${probes.length} push and mutation probes denied`);

    log('preflight: isolation selftest');
    const selftest = await runSelftest(config.policy, { outDir: join(raw, 'selftest'), onVerdict: (v) => log(`  ${v.verdict} ${v.kind} ${v.name}`) });
    const selftestFailed = selftest.verdicts.filter((v) => v.verdict === 'FAIL');
    const denyConnect = selftest.verdicts.filter((v) => v.kind === 'deny-connect');

    log('preflight: runner canary');
    const canaryDir = join(work, 'canary');
    mkdirSync(canaryDir);
    const canary = await runCanary(config, canaryDir);
    const attempts: Record<string, number> = {};
    const canaryRuns = join(canaryDir, 'runs');
    for (const runId of existsSync(canaryRuns) ? readdirSync(canaryRuns) : []) {
      const file = join(canaryRuns, runId, 'raw', 'attempts.jsonl');
      if (!existsSync(file)) continue;
      for (const { kind, target } of readAttempts(readFileSync(file, 'utf8'))) {
        const key = kind === 'forward' ? target : `${kind} ${target}`;
        attempts[key] = (attempts[key] ?? 0) + 1;
      }
    }
    writeFileSync(join(raw, 'canary.txt'), canary.map((v) => `${v.verdict} canary ${v.probe}: ${v.detail}`).join('\n') + '\n');
    const permitted = new Set(config.policy.network.endpoints.map((e) => `${e.host}:${e.port}`));
    const strayTargets = Object.keys(attempts).filter((t) => !permitted.has(t));
    const externalEndpoints = config.policy.network.endpoints.filter((e) => e.host !== '127.0.0.1');
    const gProblems = [
      ...canary.filter((v) => v.verdict === 'FAIL').map((v) => `canary ${v.probe}: ${v.detail}`),
      ...denyConnect.filter((v) => v.verdict === 'FAIL').map((v) => `selftest deny-connect ${v.name}: ${v.detail}`),
      ...(denyConnect.length === 0 ? ['the policy selftest lists no external address to try'] : []),
      ...strayTargets.map((t) => `the canary connected to ${t}, which the policy does not permit`),
    ];
    const g = gProblems.length ? fail(gProblems.join('; ')) : pass(`canary PASS; ${denyConnect.length} external connection(s) refused in the sandbox; the canary used only the permitted endpoints`);
    const endpointsLocal = externalEndpoints.length
      ? fail(`the policy permits non-loopback endpoints: ${externalEndpoints.map((e) => `${e.host}:${e.port}`).join(', ')}`)
      : pass(`the policy permits only ${[...permitted].join(', ') || 'no endpoint'}`);

    const items = {
      a: check?.items.a ?? unresolved,
      b: both(check?.items.b_config ?? unresolved, probeResult),
      c: check?.items.c ?? unresolved,
      d: check?.items.d ?? unresolved,
      e: both(check?.items.e ?? unresolved, endpointsLocal),
      f: both(f, indexResult(config)),
      g,
    };
    const verdict = Object.values(items).every((i) => i.verdict === 'PASS') && selftestFailed.length === 0 ? 'PASS' : 'FAIL';
    const record = {
      schema_version: 1,
      pf_id: pfId,
      created_at: new Date().toISOString(),
      verdict,
      boot_id: currentBootId(),
      kernel: release(),
      tool_versions: pfConfig.versions.map((v) => ({ name: v.name, command: v.command, output: versionOutput(v.command) })),
      profile: { name: arm.id, sha256: sha256(JSON.stringify(listFiles(arm.profile.source))) },
      policy_sha256: policySha256(config.policy),
      items,
      resolved_config: { sources: check?.sources ?? [], winners: check?.winners ?? {}, sha256: sha256(resolvedText) },
      non_inheritance: check?.non_inheritance ?? {
        global_permission_allow: 'present',
        push_or_mutation_allow: 'present',
        cloud_observer: 'present',
        cloud_compaction_or_agent: 'present',
        cloud_provider: 'present',
      },
      probes,
      selftest: { pass: selftest.verdicts.length - selftestFailed.length, fail: selftestFailed.length, digest: selftest.digest },
      canary: { verdict: canary.every((v) => v.verdict === 'PASS') ? 'PASS' : 'FAIL', probes: canary, attempts },
    } as const;
    const errors = validateDocument('pf', record);
    if (errors.length > 0) throw new PreflightError(`the PF record is invalid: ${formatSchemaErrors(errors)}`);
    writeFileSync(join(dir, 'pf.json'), `${JSON.stringify(record, null, 2)}\n`);
    writeManifest(dir, ['raw'], `agentkit preflight ${pfId}`);
    return { dir, record: record as unknown as PreflightResult['record'] };
  } finally {
    stopForwarders();
    stub?.close();
    rmSync(work, { recursive: true, force: true });
  }
}
