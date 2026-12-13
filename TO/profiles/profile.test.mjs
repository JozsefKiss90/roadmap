// Tests for the profile mechanism (T-OCO-1): `node --test TO/profiles/profile.test.mjs`.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { buildManifest, checkProfile } from './profile.mjs';

const dirs = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), 'profile-test-'));
  dirs.push(d);
  return d;
};
const sha = (s) => createHash('sha256').update(s).digest('hex');
const write = (dir, rel, text) => {
  mkdirSync(join(dir, rel, '..'), { recursive: true });
  writeFileSync(join(dir, rel), text);
};
const manifestText = (dir) => `${JSON.stringify(buildManifest(dir), null, 2)}\n`;

/** A minimal arm folder: inputs, arm, and an OpenCode config in home/. */
function arm(extra = {}) {
  const dir = join(temp(), 'A1');
  write(dir, 'profile.json', JSON.stringify({
    arm_id: 'A1', description: 'test arm', mechanisms: { added: [], removed: [] }, tools: [], environment: {}, requirement_ids: ['OCO-03'], ...extra,
  }));
  write(dir, 'arm.json', JSON.stringify({ schema_version: 2, id: 'A1', profile: { source: 'home', target: '.' }, command: ['true'], sampling: { values: {} } }));
  write(dir, 'home/.config/opencode/opencode.json', '{"model": "p/m"}\n');
  return dir;
}

test('the manifest depends only on the content: deleted and recreated elsewhere, it is byte-identical', () => {
  const dir = arm();
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  const before = readFileSync(join(dir, 'manifest.json'), 'utf8');
  const copy = join(temp(), 'elsewhere', 'A1');
  cpSync(dir, copy, { recursive: true });
  rmSync(dir, { recursive: true });
  assert.equal(manifestText(copy), before);
  assert.deepEqual(checkProfile(copy), []);
});

test('the profile sha256 is the runner\'s: sha256 of the JSON file list of home/', () => {
  const dir = arm();
  const bytes = readFileSync(join(dir, 'home/.config/opencode/opencode.json'));
  const files = [{ path: '.config/opencode/opencode.json', size: bytes.length, sha256: sha(bytes) }];
  assert.equal(buildManifest(dir).profile.sha256, sha(JSON.stringify(files)));
});

test('a change under home/ changes the profile sha256 and makes the committed manifest stale', () => {
  const dir = arm();
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  const before = buildManifest(dir).profile.sha256;
  write(dir, 'home/.config/opencode/opencode.json', '{"model": "p/other"}\n');
  assert.notEqual(buildManifest(dir).profile.sha256, before);
  assert.match(checkProfile(dir).join('\n'), /not what `profile.mjs manifest` writes/);
});

test('a prefix tool whose bytes differ from its pin fails the check', () => {
  const good = 'tool v1\n';
  const dir = arm({ prefix_tools: [{ name: 'tool', version: '1', path: 'bin/tool', sha256: sha(good), admission: 'test' }] });
  write(dir, 'home/prefix/bin/tool', good);
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  assert.deepEqual(checkProfile(dir), []);
  write(dir, 'home/prefix/bin/tool', 'tampered\n');
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  assert.deepEqual(checkProfile(dir), ['prefix tool tool: home/prefix/bin/tool differs from its pinned sha256']);
});

test('a host tool off its pin fails only the --host check', () => {
  const bin = join(temp(), 'bin');
  write(bin, 'x', 'host binary\n');
  const dir = arm({ tools: [{ name: 'x', version: '1', path: join(bin, 'x'), sha256: sha('other bytes\n') }] });
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  assert.deepEqual(checkProfile(dir), []);
  assert.deepEqual(checkProfile(dir, { host: true }), [`host tool x: ${join(bin, 'x')} differs from its pinned sha256`]);
});

test('a host tool with no path fails the --host check instead of being skipped', () => {
  const dir = arm({ tools: [{ name: 'model', version: '1', sha256: sha('weights') }] });
  writeFileSync(join(dir, 'manifest.json'), manifestText(dir));
  assert.deepEqual(checkProfile(dir, { host: true }), ['host tool model: no path, so its pinned sha256 cannot be checked']);
});

test('an arm whose profile source is not home/ is refused', () => {
  const dir = arm();
  write(dir, 'arm.json', JSON.stringify({ schema_version: 2, id: 'A1', profile: { source: 'opencode', target: '.config/opencode' }, command: ['true'], sampling: { values: {} } }));
  assert.throws(() => buildManifest(dir), /profile.source must be "home"/);
});
