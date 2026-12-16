import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { auditLayout, inventory, physical, unchanged } from './inventory.mjs';
import { passed } from './readiness.mjs';

function fixture(t) {
  const root = mkdtempSync('/tmp/opencode/jlcp59-test-');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('protection includes untracked/ignored files, empty directories, modes and symlink targets', t => {
  const root = fixture(t), assets = join(root, 'assets');
  mkdirSync(assets);
  mkdirSync(join(assets, 'empty'));
  writeFileSync(join(assets, '.gitignore'), '*.png\n');
  writeFileSync(join(assets, 'capture.png'), 'untracked evidence');
  writeFileSync(join(root, 'outside'), 'not part of inventory');
  symlinkSync('../outside', join(assets, 'link'));
  const before = inventory(assets);
  assert.ok(before.entries.some(e => e.path === 'capture.png' && e.sha256));
  assert.ok(before.entries.some(e => e.path === 'empty' && e.type === 'directory'));
  assert.deepEqual(before.entries.find(e => e.path === 'link'),
    { path: 'link', mode: 0o777, type: 'symlink', target: '../outside' });
  writeFileSync(join(root, 'outside'), 'changed; symlink must not be followed');
  unchanged(before, inventory(assets));
  chmodSync(join(assets, 'capture.png'), 0o700);
  assert.throws(() => unchanged(before, inventory(assets)), /changed/);
});

test('content changes, additions, deletions and retargeted links invalidate protection', t => {
  const root = fixture(t), file = join(root, 'asset');
  writeFileSync(file, 'original');
  const before = inventory(root);
  writeFileSync(file, 'modified');
  assert.throws(() => unchanged(before, inventory(root)), /changed/);
  writeFileSync(file, 'original');
  unchanged(before, inventory(root));
  writeFileSync(join(root, 'new'), 'capture');
  assert.throws(() => unchanged(before, inventory(root)), /changed/);
  rmSync(join(root, 'new'));
  rmSync(file);
  assert.throws(() => unchanged(before, inventory(root)), /changed/);
  symlinkSync('target-a', file);
  const linkBefore = inventory(root);
  rmSync(file);
  symlinkSync('target-b', file);
  assert.throws(() => unchanged(linkBefore, inventory(root)), /changed/);
});

test('missing roots, symlink roots and special files fail closed', t => {
  const root = fixture(t);
  assert.throws(() => inventory(join(root, 'missing')));
  const link = join(root, 'alias');
  symlinkSync(root, link);
  assert.throws(() => inventory(link), /physical/);
  rmSync(link);
  const fifo = join(root, 'fifo');
  assert.equal(spawnSync('/usr/bin/mkfifo', [fifo]).status, 0);
  assert.throws(() => inventory(root), /unsupported/);
});

test('layout rejects live, ancestor, sibling and symlink escapes, including future paths', t => {
  const root = fixture(t), controller = join(root, 'controller');
  mkdirSync(controller);
  const safe = { controller, protectedRoots: [join(controller, 'assets')], siblings: [join(root, 'sibling')],
    workspace: join(root, 'workspace'), home: join(root, 'home'), evidence: join(root, 'evidence') };
  assert.equal(auditLayout(safe).status, 'pass');
  for (const workspace of ['/', controller, join(controller, 'future'), root, safe.home, join(root, 'sibling', 'new')]) {
    assert.throws(() => auditLayout({ ...safe, workspace }), /overlap/);
  }
  symlinkSync(controller, join(root, 'alias'));
  assert.throws(() => auditLayout({ ...safe, workspace: join(root, 'alias', 'future') }), /overlap/);
  assert.throws(() => auditLayout({ ...safe, home: 'relative' }), /absolute/);
  symlinkSync(join(root, 'absent'), join(root, 'dangling'));
  assert.throws(() => physical(join(root, 'dangling', 'future')), /dangling/);
});

test('expanded read-only toolchain sources cannot expose operator, sibling, evidence or private home', t => {
  const root = fixture(t);
  const layout = { controller: join(root, 'controller'), protectedRoots: [join(root, 'live')],
    siblings: [join(root, 'sibling')], workspace: join(root, 'workspace'),
    home: join(root, 'home'), evidence: join(root, 'evidence') };
  assert.equal(auditLayout({ ...layout, readOnlySources: ['/usr'] }).status, 'pass');
  for (const source of ['/', root, layout.controller, layout.evidence, layout.home, layout.siblings[0], layout.protectedRoots[0]]) {
    assert.throws(() => auditLayout({ ...layout, readOnlySources: [source] }), /mount/);
  }
});

test('missing, failed, signalled or timed-out sandbox never counts as a pass', () => {
  assert.equal(passed({ status: 0, signal: null, error: null }), true);
  for (const result of [{ status: null, error: 'ENOENT' }, { status: 1 },
    { status: 0, signal: 'SIGTERM' }, { status: 0, error: 'ETIMEDOUT' }]) {
    assert.equal(passed(result), false);
  }
});
