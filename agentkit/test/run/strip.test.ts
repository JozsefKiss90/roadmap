import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeClone } from '../../src/run/clone.ts';
import { stripViolations } from '../../src/run/strip.ts';

function git(repo: string, ...args: string[]): string {
  return spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...args], { encoding: 'utf8' }).stdout.trim();
}

const GLOBS = ['**/issues/??-*.md', '**/40-report*', '**/40-report*/**', '**/implement-*.md'];

/** A repo whose second commit writes what JQS-07 strips: a Comments section, a report and an implement file. */
function history(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-strip-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'repo');
  mkdirSync(join(repo, 'd', 'issues'), { recursive: true });
  writeFileSync(join(repo, 'd', 'issues', '24-gems.md'), '# Gems\n');
  writeFileSync(join(repo, 'd', 'app.txt'), 'v1\n');
  git(repo, 'init', '-q');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  const base = git(repo, 'rev-parse', 'HEAD');
  writeFileSync(join(repo, 'd', 'issues', '24-gems.md'), '# Gems\n\n## Comments\n\nthe fix: dim after the cap\n');
  writeFileSync(join(repo, 'd', 'issues', '40-report.md'), '# Report\n');
  writeFileSync(join(repo, 'd', 'implement-24.md'), 'how it was done\n');
  writeFileSync(join(repo, 'd', 'app.txt'), 'v2\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'reference');
  const reference = git(repo, 'rev-parse', 'HEAD');
  const clone = join(root, 'clone');
  mkdirSync(clone);
  makeClone(repo, base, clone);
  return { repo, base, reference, clone };
}

test('a clone of the base holds nothing the strip globs name that was written after it', (t) => {
  const h = history(t);
  const result = stripViolations(h.repo, h.base, [h.reference], h.clone, GLOBS);
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.checked.sort(), ['d/implement-24.md', 'd/issues/24-gems.md', 'd/issues/40-report.md']);
});

test('a post-base report, implement file or Comments section in the clone is a violation', (t) => {
  const h = history(t);
  writeFileSync(join(h.clone, 'd', 'issues', '40-report.md'), '# Report\n');
  writeFileSync(join(h.clone, 'd', 'issues', '24-gems.md'), '# Gems\n\n## Comments\n\nthe fix: dim after the cap\n');
  writeFileSync(join(h.clone, 'd', 'implement-99.md'), 'not in any commit\n');
  const result = stripViolations(h.repo, h.base, [h.reference], h.clone, GLOBS);
  assert.deepEqual(result.violations.map((v) => v.path).sort(), ['d/implement-99.md', 'd/issues/24-gems.md', 'd/issues/40-report.md']);
});

test('a ref the repository does not have fails closed', (t) => {
  const h = history(t);
  assert.throws(() => stripViolations(h.repo, h.base, ['0000000000000000000000000000000000000000'], h.clone, GLOBS), /cannot diff/);
});

test('a symbolic link at a strip path is compared like a file, by its target', (t) => {
  const h = history(t);
  symlinkSync('../app.txt', join(h.clone, 'd', 'issues', '40-report.md'));
  const result = stripViolations(h.repo, h.base, [h.reference], h.clone, GLOBS);
  assert.deepEqual(result.violations.map((v) => v.path), ['d/issues/40-report.md']);
});
