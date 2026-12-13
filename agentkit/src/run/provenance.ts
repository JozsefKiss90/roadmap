/**
 * Provenance of what a run ran with (MET-RUN-09, MET-RUN-11).
 *
 * - The state of each working tree behind a pinned commit: dirty or not, the sha256 of its diff, and
 *   the untracked files under the paths the consumer says matter (the ledger command, the serving
 *   profile, the measuring code). A measured run does not start when one of those paths is dirty.
 * - The exact bytes of the configuration, copied into the run's raw folder before the agent starts,
 *   with a hash of each file, of the effective resolved configuration and of every executable the
 *   run calls. The hashes are written with the run identifier, so a file moved or edited afterwards
 *   cannot be mistaken for the one that ran.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { listFiles, sha256 } from './evidence.ts';

export interface RepoState {
  commit: string | null;
  /** Tracked files differ from the commit. */
  dirty: boolean;
  /** sha256 of `git diff HEAD --binary`, when dirty. */
  diff_sha256: string | null;
  dirty_paths: number;
  /** Dirty or untracked paths under a watched path: these stop a measured run. */
  watched_dirty: string[];
  /** Untracked files under a watched path, with their content hashes. */
  untracked: { path: string; sha256: string }[];
  /** Untracked files elsewhere: counted, not listed. */
  untracked_elsewhere: number;
}

const under = (path: string, watched: string[]) => watched.some((w) => path === w || path.startsWith(w.endsWith('/') ? w : `${w}/`));

/** The state of the working tree at `dir`; `watched` are repository-relative paths that matter to a measurement. */
export function repoState(dir: string, watched: string[] = []): RepoState {
  const git = (...args: string[]) => spawnSync('git', ['-C', dir, ...args], { encoding: 'buffer', maxBuffer: 512 * 1024 * 1024 });
  const head = git('rev-parse', 'HEAD');
  const status = git('status', '--porcelain=v1', '-z', '--untracked-files=all');
  if (head.status !== 0 || status.status !== 0) return { commit: null, dirty: false, diff_sha256: null, dirty_paths: 0, watched_dirty: [], untracked: [], untracked_elsewhere: 0 };
  const tracked: string[] = [];
  const untracked: string[] = [];
  const entries = status.stdout.toString('utf8').split('\0');
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as string;
    if (entry.length < 4) continue;
    const code = entry.slice(0, 2);
    const path = entry.slice(3);
    if (code === '??') untracked.push(path);
    else {
      tracked.push(path);
      // A rename or copy is followed by its source path.
      if (code[0] === 'R' || code[0] === 'C') i += 1;
    }
  }
  const dirty = tracked.length > 0;
  const watchedUntracked = untracked.filter((p) => under(p, watched)).sort();
  return {
    commit: head.stdout.toString('utf8').trim(),
    dirty,
    diff_sha256: dirty ? sha256(git('diff', 'HEAD', '--binary').stdout) : null,
    dirty_paths: tracked.length,
    watched_dirty: [...tracked.filter((p) => under(p, watched)), ...watchedUntracked].sort(),
    untracked: watchedUntracked.map((path) => ({ path, sha256: existsSync(join(dir, path)) && statSync(join(dir, path)).isFile() ? sha256(readFileSync(join(dir, path))) : sha256('') })),
    untracked_elsewhere: untracked.length - watchedUntracked.length,
  };
}

export interface ConfigSource {
  /** The name the copy gets under raw/config/, and its key in the hashes. */
  name: string;
  file: string;
}

export interface Executable {
  role: string;
  /** Resolved against the config's folder unless absolute. */
  path: string;
}

export interface ConfigProvenance {
  run_id: string;
  /** sha256 of each preserved file, by name; the bytes are in raw/config/<name>. */
  files: Record<string, string>;
  /** sha256 of the effective configuration, every path resolved. */
  resolved_sha256: string;
  /** The agent's own resolved configuration, as the preflight record hashed it. */
  agent_resolved_config_sha256: string | null;
  executables: { role: string; name: string; sha256: string | null }[];
  /** sha256 over the file list (path, size, sha256) of the measuring code. */
  measuring_code_sha256: string;
  lockfiles: { name: string; sha256: string | null }[];
  /** Where each preserved file was read from. Kept in the raw folder only, never in the run record. */
  origins?: Record<string, string>;
}

/**
 * Copy each source into `configDir` and hash everything the run runs with. `resolved` is the effective
 * configuration as loaded (paths absolute); only its hash is kept, so no path leaves the machine.
 */
export function preserveConfig(
  configDir: string,
  runId: string,
  sources: ConfigSource[],
  resolved: unknown,
  executables: Executable[],
  options: { baseDir: string; measuringCode: string[]; lockfiles: string[]; agentResolvedConfigSha256: string | null },
): ConfigProvenance {
  mkdirSync(configDir, { recursive: true });
  const files: Record<string, string> = {};
  for (const source of sources) {
    copyFileSync(source.file, join(configDir, source.name));
    files[source.name] = sha256(readFileSync(join(configDir, source.name)));
  }
  const hashOf = (path: string) => {
    const file = isAbsolute(path) ? path : resolve(options.baseDir, path);
    return existsSync(file) && statSync(file).isFile() ? sha256(readFileSync(file)) : null;
  };
  const provenance: ConfigProvenance = {
    run_id: runId,
    files,
    resolved_sha256: sha256(JSON.stringify(resolved)),
    agent_resolved_config_sha256: options.agentResolvedConfigSha256,
    executables: executables.map((e) => ({ role: e.role, name: basename(e.path), sha256: hashOf(e.path) })),
    measuring_code_sha256: sha256(JSON.stringify(options.measuringCode.flatMap((dir) => listFiles(dir)))),
    lockfiles: options.lockfiles.map((path) => ({ name: basename(path), sha256: hashOf(path) })),
    origins: Object.fromEntries(sources.map((source) => [source.name, resolve(source.file)])),
  };
  writeFileSync(join(configDir, 'hashes.json'), `${JSON.stringify(provenance, null, 2)}\n`);
  return provenance;
}

/** The preserved files whose bytes no longer match the hashes recorded for the run. */
export function configMismatches(configDir: string, provenance: ConfigProvenance): string[] {
  return Object.entries(provenance.files)
    .filter(([name, hash]) => !existsSync(join(configDir, name)) || sha256(readFileSync(join(configDir, name))) !== hash)
    .map(([name]) => name)
    .sort();
}

/** The preserved files whose original no longer has the bytes that ran (edited, moved or deleted since). */
export function changedSinceRun(provenance: ConfigProvenance): string[] {
  return Object.entries(provenance.origins ?? {})
    .filter(([name, file]) => !existsSync(file) || sha256(readFileSync(file)) !== provenance.files[name])
    .map(([name]) => name)
    .sort();
}
