/**
 * Benchmark isolation (TOK-SEC-11…14): build a Bubblewrap command from a declarative policy.
 *
 * The sandbox starts from an empty root. Only what the policy declares is mounted: the toolchain
 * read-only, the run's workspace and private home read-write, and a directory of forwarding
 * sockets for the permitted loopback endpoints. Every namespace is unshared, so the network has
 * only the sandbox's own loopback; `isolate-relay.ts` carries the permitted endpoints across.
 * The workstation-specific deny list and toolchain are data, passed in as a policy file.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, normalize, relative, sep } from 'node:path';
import { validateDocument } from '../schema/schemas.ts';

export interface Endpoint {
  host: '127.0.0.1';
  port: number;
}

export interface ProbeCommand {
  name: string;
  command: string[];
  cwd?: string;
  timeout_seconds?: number;
}

export interface SelftestSpec {
  workspace: { repo: string; ref: string; path: string };
  allow: ProbeCommand[];
  deny_read: { name: string; path: string }[];
  deny_connect: { name: string; host: string; port: number }[];
  deny_command: ProbeCommand[];
}

/** An isolation policy as written: valid against schema/isolation-policy.schema.json. */
export interface Policy {
  schema_version: 1;
  description?: string;
  bwrap: string;
  toolchain: string[];
  symlinks?: { path: string; target: string }[];
  home_binds?: { source: string; path: string }[];
  deny: string[];
  env: Record<string, string>;
  /** Variables copied by name from the invoking environment, so secrets stay out of the policy. */
  pass_env?: string[];
  network: { endpoints: Endpoint[] };
  selftest?: SelftestSpec;
}

/** A policy after validation, with ${HOME} expanded and paths normalised. */
export type ResolvedPolicy = Policy & {
  symlinks: { path: string; target: string }[];
  home_binds: { source: string; path: string }[];
};

/** Where one run lives on the host. Each path is bound at the same path inside the sandbox. */
export interface RunPaths {
  /** The run clone, read-write. */
  workspace: string;
  /** The run's private home, read-write. */
  home: string;
  /** Directory of forwarding sockets, read-write; bound only when the policy has endpoints. */
  netDir?: string;
  /** Extra files bound read-only, such as the relay script. */
  extraReadOnly?: string[];
  /** Working directory inside the sandbox; defaults to the workspace. */
  cwd?: string;
}

/** A policy that cannot be applied safely. The sandbox is never started with one. */
export class PolicyError extends Error {}

const HOME_TOKEN = '${HOME}';

function expandHome(value: string, home: string): string {
  return value.startsWith(HOME_TOKEN) ? home + value.slice(HOME_TOKEN.length) : value;
}

/** Validate a policy against its schema and expand ${HOME} (in paths, env values and probe commands). Throws PolicyError if it is not valid. */
export function resolvePolicy(policy: unknown, options: { home?: string } = {}): ResolvedPolicy {
  const errors = validateDocument('isolation-policy', policy);
  if (errors.length > 0) {
    throw new PolicyError(`invalid isolation policy: ${errors.map((e) => `${e.path || '/'} ${e.message}`).join('; ')}`);
  }
  const home = options.home ?? homedir();
  const p = policy as Policy;
  const path = (v: string) => normalize(expandHome(v, home));
  const text = (v: string) => v.split(HOME_TOKEN).join(home);
  const probe = (c: ProbeCommand): ProbeCommand => ({ ...c, command: c.command.map(text) });
  return {
    ...p,
    bwrap: path(p.bwrap),
    toolchain: p.toolchain.map(path),
    symlinks: p.symlinks ?? [],
    home_binds: (p.home_binds ?? []).map((b) => ({ source: path(b.source), path: b.path })),
    deny: p.deny.map(path),
    env: Object.fromEntries(Object.entries(p.env).map(([k, v]) => [k, text(v)])),
    selftest: p.selftest && {
      ...p.selftest,
      workspace: { ...p.selftest.workspace, repo: path(p.selftest.workspace.repo) },
      allow: p.selftest.allow.map(probe),
      deny_read: p.selftest.deny_read.map((d) => ({ ...d, path: path(d.path) })),
      deny_command: p.selftest.deny_command.map(probe),
    },
  };
}

/** Read and resolve a policy file. A missing, unreadable or invalid file is a PolicyError: the caller fails closed. */
export function loadPolicy(file: string, options: { home?: string } = {}): ResolvedPolicy {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new PolicyError(`cannot read isolation policy ${file}: ${(error as Error).message}`);
  }
  return resolvePolicy(raw, options);
}

/** True if `inner` is `outer` or lies inside it. */
export function within(inner: string, outer: string): boolean {
  const rel = relative(outer, inner);
  return rel === '' || (!isAbsolute(rel) && rel.split(sep)[0] !== '..');
}

function realOrSelf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/** Refuse a bind source that equals, contains or lies inside a denied path, by its own path or where its links lead. */
function assertAllowed(source: string, deny: string[], what: string): void {
  if (!isAbsolute(source)) throw new PolicyError(`${what} ${source} is not absolute`);
  if (!existsSync(source)) throw new PolicyError(`${what} ${source} does not exist`);
  const denied = deny.flatMap((d) => [d, realOrSelf(d)]);
  for (const candidate of new Set([source, realOrSelf(source)])) {
    for (const d of denied) {
      if (within(candidate, d) || within(d, candidate)) {
        const via = candidate === source ? '' : ` (${candidate})`;
        throw new PolicyError(`${what} ${source}${via} overlaps the denied path ${d}`);
      }
    }
  }
}

const depth = (path: string) => normalize(path).split(sep).filter(Boolean).length;

/**
 * The bwrap arguments that run `command` under `policy` for one run. Throws PolicyError rather than
 * build a sandbox that would mount a denied path or a path that is missing.
 */
export function buildSandboxArgs(
  policy: ResolvedPolicy,
  run: RunPaths,
  command: string[],
  hostEnv: Record<string, string | undefined> = process.env,
): string[] {
  if (command.length === 0) throw new PolicyError('no command to run');
  const binds: { flag: '--bind' | '--ro-bind'; source: string; target: string }[] = [];
  for (const path of policy.toolchain) {
    assertAllowed(path, policy.deny, 'toolchain path');
    binds.push({ flag: '--ro-bind', source: path, target: path });
  }
  for (const path of run.extraReadOnly ?? []) {
    assertAllowed(path, policy.deny, 'read-only file');
    binds.push({ flag: '--ro-bind', source: path, target: path });
  }
  assertAllowed(run.workspace, policy.deny, 'workspace');
  binds.push({ flag: '--bind', source: run.workspace, target: run.workspace });
  assertAllowed(run.home, policy.deny, 'private home');
  binds.push({ flag: '--bind', source: run.home, target: run.home });
  for (const b of policy.home_binds) {
    assertAllowed(b.source, policy.deny, 'home bind');
    binds.push({ flag: '--ro-bind', source: b.source, target: join(run.home, b.path) });
  }
  if (policy.network.endpoints.length > 0) {
    if (run.netDir === undefined) throw new PolicyError('the policy has endpoints but the run has no socket directory');
    assertAllowed(run.netDir, policy.deny, 'socket directory');
    binds.push({ flag: '--bind', source: run.netDir, target: run.netDir });
  }
  // Parents first: bwrap mounts in order, so a later parent bind would hide an earlier child.
  binds.sort((a, b) => depth(a.target) - depth(b.target) || a.target.localeCompare(b.target));

  const local = (v: string) => v.split('${RUN_HOME}').join(run.home).split('${WORKSPACE}').join(run.workspace);
  const passed = (policy.pass_env ?? []).flatMap((name) => (hostEnv[name] === undefined ? [] : [[name, hostEnv[name] as string]]));
  const env: Record<string, string> = {
    ...Object.fromEntries(Object.entries(policy.env).map(([k, v]) => [k, local(v)])),
    ...Object.fromEntries(passed),
    HOME: run.home,
    TMPDIR: '/tmp',
    XDG_CONFIG_HOME: join(run.home, '.config'),
    XDG_DATA_HOME: join(run.home, '.local', 'share'),
    XDG_CACHE_HOME: join(run.home, '.cache'),
    XDG_STATE_HOME: join(run.home, '.local', 'state'),
  };

  return [
    '--unshare-all',
    '--die-with-parent',
    '--new-session',
    '--clearenv',
    '--proc', '/proc',
    '--dev', '/dev',
    '--tmpfs', '/tmp',
    ...binds.flatMap((b) => [b.flag, b.source, b.target]),
    ...policy.symlinks.flatMap((l) => ['--symlink', l.target, l.path]),
    ...Object.entries(env).flatMap(([k, v]) => ['--setenv', k, v]),
    '--chdir', run.cwd ?? run.workspace,
    '--',
    ...command,
  ];
}
