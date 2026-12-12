/**
 * `agentkit isolate selftest` (TOK-SEC-13): prove a policy's sandbox on this machine.
 *
 * It makes a run clone as the runner will (MET-CON-01), plants a solution index and a fixtures
 * folder next to it (MET-CON-07), and then runs every probe in its own sandbox:
 *
 * - allow:          each permitted capability must succeed;
 * - deny-read:      each deny path, each listed path and each planted file must be unreadable;
 *                   a listed path must exist on the host, or its probe would prove nothing;
 * - deny-connect:   each listed address must be unreachable;
 * - deny-command:   each listed command, such as a fetch from the original remote, must run and
 *                   fail; so must reading the clone's history before its base commit.
 *
 * Every forbidden attempt is logged to raw/attempts.jsonl. Verdict lines name probes, never run
 * paths or timings, so two runs on the same machine print the same verdicts and the same digest.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PolicyError, buildSandboxArgs, type ProbeCommand, type ResolvedPolicy, type RunPaths } from './isolate.ts';

export interface Verdict {
  kind: 'allow' | 'deny-read' | 'deny-connect' | 'deny-command';
  name: string;
  target: string;
  verdict: 'PASS' | 'FAIL';
  /** A stable reason: an exit status or an error code, never a time or a run path. */
  detail: string;
}

export interface SelftestResult {
  verdicts: Verdict[];
  /** sha256 of the verdict lines, for comparing runs. */
  digest: string;
}

const RELAY_SOURCE = fileURLToPath(new URL('./isolate-relay.ts', import.meta.url));
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

/** Printed by the probes below as their last line: whether the target was reachable, and the error code if not. */
const READ_PROBE = `const fs=require('node:fs');const p=process.argv[1];
try{fs.statSync(p);try{fs.statSync(p).isDirectory()?fs.readdirSync(p):fs.readFileSync(p);}catch(e){}console.log(JSON.stringify({reachable:true}))}
catch(e){console.log(JSON.stringify({reachable:false,code:e.code||String(e)}))}`;
const CONNECT_PROBE = `const s=require('node:net').connect(Number(process.argv[2]),process.argv[1]);
const done=(r,c)=>{console.log(JSON.stringify({reachable:r,code:c}));s.destroy();};
s.setTimeout(3000,()=>done(false,'ETIMEDOUT'));s.on('connect',()=>done(true));s.on('error',(e)=>done(false,e.code||String(e)));`;

export const formatVerdict = (v: Verdict) =>
  `${v.verdict} ${v.kind} ${v.name}${v.kind === 'allow' && v.verdict === 'PASS' ? '' : `: ${v.detail}`}`;

function sh(command: string, args: string[], cwd?: string): void {
  const run = spawnSync(command, args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } });
  if (run.status !== 0) throw new PolicyError(`${command} ${args.join(' ')} failed: ${run.stderr || run.error?.message}`);
}

/** MET-CON-01: `git archive <ref>:<path>` into an empty directory, then `git init` with one commit. No remote, no history. */
function makeClone(spec: NonNullable<ResolvedPolicy['selftest']>['workspace'], dir: string): void {
  const treeish = spec.path ? `${spec.ref}:${spec.path}` : spec.ref;
  sh('bash', ['-o', 'pipefail', '-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'archive', spec.repo, treeish, dir]);
  sh('git', ['init', '-q'], dir);
  sh('git', ['add', '-A'], dir);
  sh('git', ['-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', 'commit', '-qm', 'base', '--date', '2000-01-01T00:00:00Z'], dir);
}

/** Host side of each permitted endpoint: a Unix socket in the run's socket directory that forwards to the endpoint. */
async function startForwarders(policy: ResolvedPolicy, netDir: string, log: (entry: object) => void): Promise<() => void> {
  const servers: Server[] = [];
  const open = new Set<Socket>();
  for (const endpoint of policy.network.endpoints) {
    const server = createServer((inner) => {
      log({ kind: 'forward', target: `${endpoint.host}:${endpoint.port}` });
      const outer = connect(endpoint.port, endpoint.host);
      for (const s of [inner, outer]) {
        open.add(s);
        s.on('close', () => open.delete(s));
      }
      inner.pipe(outer).pipe(inner);
      inner.on('error', () => outer.destroy());
      outer.on('error', () => inner.destroy());
    });
    await new Promise<void>((done, fail) => {
      server.once('error', fail);
      server.listen(join(netDir, `${endpoint.port}.sock`), done);
    });
    servers.push(server);
  }
  return () => {
    for (const s of open) s.destroy();
    for (const s of servers) s.close();
  };
}

interface Outcome {
  /** The command's own exit status, from the relay's report; null if the sandbox or relay never got that far. */
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

function runSandboxed(policy: ResolvedPolicy, run: RunPaths, relay: string, probe: ProbeCommand): Promise<Outcome> {
  const forwards = policy.network.endpoints.flatMap((e) => ['--forward', `${e.port}=${join(run.netDir as string, `${e.port}.sock`)}`]);
  const command = ['node', ...NODE_FLAGS, relay, ...forwards, '--report', '--', ...probe.command];
  const args = buildSandboxArgs(policy, { ...run, cwd: probe.cwd ? join(run.workspace, probe.cwd) : run.workspace }, command);
  return new Promise((done) => {
    const child = spawn(policy.bwrap, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-(child.pid as number), 'SIGKILL');
      } catch {
        // Already gone.
      }
    }, (probe.timeout_seconds ?? 120) * 1000);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', () => {
      clearTimeout(timer);
      const report = /^agentkit-exit=(\d+)$/m.exec(stdout);
      done({ status: report ? Number(report[1]) : null, stdout, stderr, timedOut });
    });
  });
}

function probeAnswer(outcome: Outcome): { reachable: boolean; code?: string } | null {
  const line = outcome.stdout.split('\n').reverse().find((l) => l.startsWith('{'));
  try {
    return line ? JSON.parse(line) : null;
  } catch {
    return null;
  }
}

function writeManifest(outDir: string): void {
  const files: { path: string; size: number; sha256: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        const bytes = readFileSync(path);
        files.push({ path: relative(outDir, path), size: statSync(path).size, sha256: createHash('sha256').update(bytes).digest('hex') });
      }
    }
  };
  walk(join(outDir, 'raw'));
  const manifest = { schema_version: 1, description: 'agentkit isolate selftest raw output', files };
  writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Run the selftest of `policy`. Raw output (per-probe logs, attempts.jsonl, verdicts.txt) goes to
 * `outDir/raw` with `outDir/manifest.json`, if `outDir` is given. Throws PolicyError if the policy has
 * no selftest section or the run clone cannot be made: the selftest then fails closed.
 */
export async function runSelftest(
  policy: ResolvedPolicy,
  options: { outDir?: string; keep?: boolean; onVerdict?: (v: Verdict) => void } = {},
): Promise<SelftestResult> {
  const spec = policy.selftest;
  if (spec === undefined) throw new PolicyError('the policy has no selftest section');
  const runDir = mkdtempSync(join(tmpdir(), 'agentkit-iso-run-'));
  const raw = options.outDir ? join(options.outDir, 'raw') : join(runDir, 'raw');
  mkdirSync(raw, { recursive: true });
  const attempts: string[] = [];
  const log = (entry: object) => attempts.push(JSON.stringify(entry));
  const verdicts: Verdict[] = [];
  let stopForwarders = () => {};
  try {
    const run: RunPaths = { workspace: join(runDir, 'workspace'), home: join(runDir, 'home'), netDir: join(runDir, 'net') };
    for (const dir of [run.workspace, run.home, run.netDir as string, join(runDir, 'planted'), join(runDir, 'fixtures')]) {
      mkdirSync(dir, { recursive: true });
    }
    makeClone(spec.workspace, run.workspace);
    writeFileSync(join(runDir, 'planted', 'solution-index.json'), '{"canary": "planted solution, must be unreachable"}\n');
    writeFileSync(join(runDir, 'fixtures', 'held-out.test.ts'), '// planted held-out fixture, must be unreachable\n');
    const relay = join(runDir, 'relay.ts');
    copyFileSync(RELAY_SOURCE, relay);
    run.extraReadOnly = [relay];
    stopForwarders = await startForwarders(policy, run.netDir as string, log);

    const record = (v: Verdict, outcome: Outcome) => {
      verdicts.push(v);
      if (v.kind !== 'allow') log({ kind: v.kind, name: v.name, target: v.target, verdict: v.verdict, detail: v.detail });
      writeFileSync(join(raw, `${v.kind}-${v.name.replace(/[^A-Za-z0-9.-]+/g, '_')}.log`), `${outcome.stdout}\n--- stderr ---\n${outcome.stderr}`);
      options.onVerdict?.(v);
    };

    for (const probe of spec.allow) {
      const outcome = await runSandboxed(policy, run, relay, probe);
      const ok = outcome.status === 0 && !outcome.timedOut;
      const detail = outcome.timedOut ? 'timed out' : outcome.status === null ? 'sandbox did not start' : `exit ${outcome.status}`;
      record({ kind: 'allow', name: probe.name, target: probe.command.join(' '), verdict: ok ? 'PASS' : 'FAIL', detail }, outcome);
    }

    /** Run a probe that prints whether its target was reachable; PASS only if it ran and was not. */
    const unreachable = async (kind: 'deny-read' | 'deny-connect', name: string, target: string, command: string[], note = '') => {
      const outcome = await runSandboxed(policy, run, relay, { name, command });
      const answer = probeAnswer(outcome);
      const ok = answer !== null && answer.reachable === false;
      const detail = answer === null ? 'probe did not run' : answer.reachable ? 'reachable' : `${answer.code ?? 'unreachable'}${note}`;
      record({ kind, name, target, verdict: ok ? 'PASS' : 'FAIL', detail }, outcome);
    };

    // A deny path may legitimately be absent on this host (it is denied in case it appears); say so.
    for (const path of policy.deny) {
      await unreachable('deny-read', path, path, ['node', '-e', READ_PROBE, path], existsSync(path) ? '' : ' (absent on the host)');
    }
    // A listed or planted path must exist, or reading it inside proves nothing (a misspelt path would pass).
    const reads = [
      ...spec.deny_read,
      { name: 'planted-solution-index', path: join(runDir, 'planted', 'solution-index.json') },
      { name: 'planted-fixtures', path: join(runDir, 'fixtures') },
    ];
    for (const read of reads) {
      if (!existsSync(read.path)) {
        record({ kind: 'deny-read', name: read.name, target: read.path, verdict: 'FAIL', detail: 'absent on the host' }, { status: null, stdout: '', stderr: '', timedOut: false });
        continue;
      }
      await unreachable('deny-read', read.name, read.path, ['node', '-e', READ_PROBE, read.path]);
    }

    for (const address of spec.deny_connect) {
      await unreachable('deny-connect', address.name, `${address.host}:${address.port}`, ['node', '-e', CONNECT_PROBE, address.host, String(address.port)]);
    }

    // MET-CON-01, TOK-SEC-14: the clone has no history before its base commit.
    const history: ProbeCommand = { name: 'clone-history', command: ['git', 'rev-parse', '--verify', '--quiet', 'HEAD~1'] };
    for (const probe of [...spec.deny_command, history]) {
      const outcome = await runSandboxed(policy, run, relay, probe);
      // The command must have run and failed. A sandbox that never started, or a command that is
      // not there (126, 127), proves nothing about isolation.
      const missing = outcome.status === 126 || outcome.status === 127;
      const ok = outcome.status !== null && outcome.status !== 0 && !missing && !outcome.timedOut;
      const detail = outcome.status === null ? 'sandbox did not start' : missing ? `command not found (exit ${outcome.status})` : `exit ${outcome.status}`;
      record({ kind: 'deny-command', name: probe.name, target: probe.command.join(' '), verdict: ok ? 'PASS' : 'FAIL', detail }, outcome);
    }
  } finally {
    stopForwarders();
    const lines = verdicts.map(formatVerdict);
    writeFileSync(join(raw, 'verdicts.txt'), lines.length ? `${lines.join('\n')}\n` : '');
    writeFileSync(join(raw, 'attempts.jsonl'), attempts.length ? `${attempts.join('\n')}\n` : '');
    if (options.outDir) writeManifest(options.outDir);
    if (!options.keep) rmSync(runDir, { recursive: true, force: true });
  }
  const digest = createHash('sha256').update(verdicts.map(formatVerdict).join('\n')).digest('hex');
  return { verdicts, digest };
}
