/**
 * Running a command in a policy's sandbox, shared by the isolation selftest and the runner.
 *
 * The command runs under `isolate-relay.ts`, which carries each permitted endpoint across the
 * network namespace through a Unix socket (`startForwarders` is the host side) and reports the
 * command's own exit status. bwrap runs in its own process group; a timeout or a cancellation
 * kills that group, and `--die-with-parent` takes the sandbox's whole PID namespace with it.
 */
import { spawn } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSandboxArgs, type ResolvedPolicy, type RunPaths } from './isolate.ts';
import type { RequestLog } from './request-log.ts';

const RELAY_SOURCE = fileURLToPath(new URL('./isolate-relay.ts', import.meta.url));
const NODE_FLAGS = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

/** Copy the relay into `dir` (outside the workspace), to be bound read-only; returns its path. */
export function installRelay(dir: string): string {
  const relay = join(dir, 'relay.ts');
  copyFileSync(RELAY_SOURCE, relay);
  return relay;
}

/** Host side of each permitted endpoint: a Unix socket in the run's socket directory that forwards to the endpoint. */
export async function startForwarders(policy: ResolvedPolicy, netDir: string, log: (entry: object) => void, requests?: RequestLog, gatewaySocket?: string): Promise<() => void> {
  const servers: Server[] = [];
  const open = new Set<Socket>();
  for (const endpoint of policy.network.endpoints) {
    const server = createServer((inner) => {
      log({ kind: 'forward', target: `${endpoint.host}:${endpoint.port}` });
      const outer = gatewaySocket ? connect(gatewaySocket) : connect(endpoint.port, endpoint.host);
      for (const s of [inner, outer]) {
        open.add(s);
        s.on('close', () => open.delete(s));
      }
      // The request log listens beside the pipe: it is handed the same chunks and writes to neither socket.
      const tap = requests?.connection(`${endpoint.host}:${endpoint.port}`);
      if (tap) {
        inner.on('data', (chunk: Buffer) => tap.clientData(chunk));
        outer.on('data', (chunk: Buffer) => tap.upstreamData(chunk));
        inner.on('close', () => tap.end('client_closed'));
        outer.on('close', () => tap.end('upstream_closed'));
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
    // Exchanges still open are the run's interrupted requests: they are written before the sockets go.
    requests?.close();
    for (const s of open) s.destroy();
    for (const s of servers) s.close();
  };
}

export interface SandboxResult {
  /** The command's own exit status, from the relay's report; null if the sandbox or relay never got that far. */
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  cancelled: boolean;
  /** Ended through `terminate`: a safety stop, not the user's cancellation. */
  terminated: boolean;
  /** The sandbox's process group; gone by the time this resolves. */
  pgid: number | null;
}

export interface SandboxOptions {
  input?: string;
  timeoutSeconds: number;
  /** Aborting kills the sandbox's process group, as a timeout does. */
  signal?: AbortSignal;
  /** Called once the sandbox has started, with its process group. */
  onStart?: (pgid: number) => void;
  /** Aborting kills the process group at once and marks the result `terminated` (MET-PRO-17). */
  terminate?: AbortSignal;
  /** Sees each chunk the command prints, as it arrives. */
  onOutput?: (text: string) => void;
}

/** Run `command` in the sandbox `run` under `policy`, through the relay at `relay`. Never rejects. */
export function runSandboxed(policy: ResolvedPolicy, run: RunPaths, relay: string, command: string[], options: SandboxOptions): Promise<SandboxResult> {
  const forwards = policy.network.endpoints.flatMap((e) => ['--forward', `${e.port}=${join(run.netDir as string, `${e.port}.sock`)}`]);
  const args = buildSandboxArgs(policy, { ...run, extraReadOnly: [...(run.extraReadOnly ?? []), relay] }, [
    'node', ...NODE_FLAGS, relay, ...forwards, '--report', '--', ...command,
  ]);
  return new Promise((done) => {
    const child = spawn(policy.bwrap, args, { detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    child.stdin.on('error', () => {}); // early sandbox exit closes the input pipe
    child.stdin.end(options.input);
    const pgid = child.pid ?? null;
    if (pgid !== null) options.onStart?.(pgid);
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let cancelled = false;
    const kill = () => {
      if (pgid === null) return;
      try {
        process.kill(-pgid, 'SIGKILL');
      } catch {
        // Already gone.
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      kill();
    }, options.timeoutSeconds * 1000);
    const onAbort = () => {
      cancelled = true;
      kill();
    };
    if (options.signal?.aborted) onAbort();
    options.signal?.addEventListener('abort', onAbort, { once: true });
    let terminated = false;
    const onTerminate = () => {
      terminated = true;
      kill();
    };
    if (options.terminate?.aborted) onTerminate();
    options.terminate?.addEventListener('abort', onTerminate, { once: true });
    child.stdout.on('data', (d) => {
      stdout += d;
      options.onOutput?.(String(d));
    });
    child.stderr.on('data', (d) => {
      stderr += d;
      options.onOutput?.(String(d));
    });
    child.on('error', (error) => (stderr += `\nspawn ${policy.bwrap}: ${error.message}`));
    child.on('close', () => {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
      options.terminate?.removeEventListener('abort', onTerminate);
      kill();
      // The relay prints its report after the command has exited, so the last one is the relay's:
      // the command shares stdout and could print a forged one earlier.
      const reports = [...stdout.matchAll(/^agentkit-exit=(\d+)$/gm)];
      const report = reports[reports.length - 1];
      done({ status: report ? Number(report[1]) : null, stdout, stderr, timedOut, cancelled, terminated, pgid });
    });
  });
}

/** The command's own stdout: the sandbox's stdout without the relay's final report line. */
export function commandStdout(result: SandboxResult): string {
  const reports = [...result.stdout.matchAll(/^agentkit-exit=\d+$\n?/gm)];
  const last = reports[reports.length - 1];
  return last?.index === undefined ? result.stdout : result.stdout.slice(0, last.index) + result.stdout.slice(last.index + last[0].length);
}

/**
 * The entries of a run's connection log (raw/attempts.jsonl). A line that is not JSON, such as
 * one cut off when the sandbox was killed, is returned as `{ kind: 'unreadable', target: <line> }`,
 * so a reader counts it rather than failing on it.
 */
export function readAttempts(text: string): { kind: string; target: string }[] {
  return text.split('\n').filter(Boolean).map((line) => {
    try {
      const entry = JSON.parse(line) as { kind?: unknown; target?: unknown };
      return { kind: String(entry.kind ?? '?'), target: String(entry.target ?? '?') };
    } catch {
      return { kind: 'unreadable', target: line.slice(0, 80) };
    }
  });
}
