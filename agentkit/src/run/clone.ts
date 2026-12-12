/**
 * The run clone (MET-CON-01): `git archive <ref>[:<path>]` into an empty directory, then `git init`
 * with one commit. No remote, no reflog, no objects beyond the base.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** A git command, or an archive, that failed; the caller decides whether that is a policy or an infra failure. */
export class CloneError extends Error {}

/** Git with no user or system configuration, so nothing on the host changes how the clone is made. */
export function git(cwd: string, args: string[]): string {
  const run = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    // A whole-tree listing of a large repository outgrows spawnSync's default 1 MiB.
    maxBuffer: 1 << 30,
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
  });
  if (run.status !== 0) throw new CloneError(`git ${args.join(' ')} failed: ${(run.stderr || run.error?.message || '').trim()}`);
  return run.stdout;
}

/** Make a one-commit clone of `repo` at `ref` (optionally only its `path` subtree) in the empty directory `dir`; returns the clone's commit. */
export function makeClone(repo: string, ref: string, dir: string, path?: string): string {
  const treeish = path ? `${ref}:${path}` : ref;
  const archive = spawnSync('bash', ['-o', 'pipefail', '-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'archive', repo, treeish, dir], {
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
  });
  if (archive.status !== 0) throw new CloneError(`git archive ${treeish} of ${repo} failed: ${archive.stderr.trim()}`);
  git(dir, ['init', '-q']);
  git(dir, ['add', '-A']);
  git(dir, ['-c', 'user.name=agentkit', '-c', 'user.email=agentkit@localhost', 'commit', '-qm', 'base', '--allow-empty', '--date', '2000-01-01T00:00:00Z']);
  return git(dir, ['rev-parse', 'HEAD']).trim();
}

/**
 * Replace the working tree of the clone in `dir` with `repo`'s tree at `ref`, keeping the clone's own
 * commit: the result looks like an agent's uncommitted change on top of the clone's base.
 */
export function overlayTree(repo: string, ref: string, dir: string): void {
  for (const entry of readdirSync(dir)) if (entry !== '.git') rmSync(join(dir, entry), { recursive: true, force: true });
  const archive = spawnSync('bash', ['-o', 'pipefail', '-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'archive', repo, ref, dir], {
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
  });
  if (archive.status !== 0) throw new CloneError(`git archive ${ref} of ${repo} failed: ${archive.stderr.trim()}`);
}
