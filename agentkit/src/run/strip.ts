/**
 * The strip assertion (JQS-07, MET-CON-01): a run clone of the base must hold nothing the consumer's
 * strip globs name that was written after the base, such as an issue's later Comments section, a
 * report or an implementation note. `git archive <base>` leaves them out by construction; this
 * asserts it, so a wrong base or a clone made another way cannot pass unnoticed.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { CloneError, git } from './clone.ts';
import { matchesAny } from '../eval/glob.ts';

export interface StripViolation {
  path: string;
  detail: string;
}

export interface StripResult {
  /** The strip-glob paths written after the base (by any of the refs) that were looked for. */
  checked: string[];
  violations: StripViolation[];
}

/** Git's blob id of `content`, as `git hash-object` gives it. */
function blobId(content: Buffer): string {
  return createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
}

function readdirEntryIsLink(path: string): boolean {
  try {
    readlinkSync(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * The refs whose post-base files the strip assertion looks for: the task's reference commit, if any, and
 * the source repository's HEAD, resolved to a commit id so the run record says what was compared.
 */
export function stripRefs(repo: string, reference: string | undefined): string[] {
  return [...(reference ? [reference] : []), git(repo, ['rev-parse', '--verify', 'HEAD^{commit}']).trim()];
}

function walk(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (!prefix && entry.name === '.git') continue;
    if (entry.isDirectory()) out.push(...walk(dir, rel));
    // A symbolic link is checked too: git stores it as a blob of its target, and it can reach any file.
    else if (entry.isFile() || entry.isSymbolicLink()) out.push(rel);
  }
  return out;
}

/**
 * Compare the clone with the base: every file in `cloneDir` matching `globs` must be in the base's tree
 * with the same content. `checked` lists the matching paths that any of `refs` (a reference commit, the
 * source repository's HEAD) adds or changes after the base. A ref or base git cannot read throws.
 */
export function stripViolations(repo: string, base: string, refs: string[], cloneDir: string, globs: string[]): StripResult {
  const checked = new Set<string>();
  for (const ref of refs) {
    let names: string;
    try {
      names = git(repo, ['diff', '--name-only', '--no-renames', '--diff-filter=AM', '-z', base, ref]);
    } catch (error) {
      if (error instanceof CloneError) throw new CloneError(`strip: cannot diff ${base}..${ref}: ${error.message}`);
      throw error;
    }
    for (const path of names.split('\0')) if (path && matchesAny(path, globs)) checked.add(path);
  }

  const atBase = new Map<string, string>();
  for (const line of git(repo, ['ls-tree', '-r', '-z', base]).split('\0')) {
    const match = /^\d+ blob ([0-9a-f]+)\t(.+)$/.exec(line);
    if (match && matchesAny(match[2] as string, globs)) atBase.set(match[2] as string, match[1] as string);
  }

  const violations: StripViolation[] = [];
  for (const path of walk(cloneDir).filter((p) => matchesAny(p, globs))) {
    const blob = atBase.get(path);
    const full = join(cloneDir, path);
    const content = readdirEntryIsLink(full) ? Buffer.from(readlinkSync(full)) : readFileSync(full);
    if (blob === undefined) violations.push({ path, detail: 'not in the base commit: written after it' });
    else if (blobId(content) !== blob) violations.push({ path, detail: 'differs from the base commit: changed after it' });
  }
  return { checked: [...checked], violations };
}
