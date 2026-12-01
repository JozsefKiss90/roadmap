// Tests for the scope helper. They run the command the way the skill does and
// look only at what it prints and its exit code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const repoRoot = resolve(here, '../../../..');

const git = (cwd, ...args) =>
  execFileSync(
    'git',
    ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args],
    { cwd, encoding: 'utf8' },
  ).trim();

/** Copies a sample tracker into a fresh git repo as `.scratch/` and commits it. */
function repoWith(sample) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-test-'));
  cpSync(join(here, 'samples', sample), join(dir, '.scratch'), { recursive: true });
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'sample');
  return dir;
}

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [helper, ...args], { cwd, encoding: 'utf8' });
  return { ...result, json: result.stdout ? JSON.parse(result.stdout) : null };
}

function withRepo(sample, body) {
  const dir = repoWith(sample);
  try {
    return body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const ticketFacts = (packet) =>
  packet.tickets.map((t) => [t.number, t.type, t.status, t.blockers.join(' '), t.state]);

test('read prints the tickets of a wayfinder effort from their plain header lines', () => {
  withRepo('wayfinder', (dir) => {
    const { status, json } = run(dir, 'read', 'trail');
    assert.equal(status, 0);
    assert.equal(json.effort, 'trail');
    assert.deepEqual(ticketFacts(json), [
      ['01', 'research', 'resolved', '', 'resolved'],
      ['02', 'grilling', 'claimed', '01', 'claimed'],
      ['03', 'prototype', 'open', '01 02', 'blocked'],
      ['04', 'research', 'open', '01', 'open'],
      ['05', 'task', 'open', '', 'open'],
    ]);
    assert.deepEqual(json.tickets[0], {
      number: '01',
      slug: 'first-question',
      title: 'First question',
      file: '.scratch/trail/issues/01-first-question.md',
      // the title down to the last header line, which is what a page cites for a ticket's facts
      header: { line: 1, end_line: 6 },
      type: 'research',
      status: 'resolved',
      blockers: [],
      checklist: { ticked: 0, total: 0 },
      state: 'resolved',
    });
  });
});

test('the frontier is the open, unblocked, unclaimed tickets, lowest number first', () => {
  withRepo('wayfinder', (dir) => {
    assert.deepEqual(run(dir, 'read', 'trail').json.frontier, ['04', '05']);
  });
});

test('read prints the tickets of an implementation effort from their bold header lines', () => {
  withRepo('implementation', (dir) => {
    const { status, json } = run(dir, 'read', 'build');
    assert.equal(status, 0);
    assert.deepEqual(ticketFacts(json), [
      // every acceptance box ticked: resolved, though the status line never changes
      ['01', 'implementation', 'ready-for-agent', '', 'resolved'],
      ['02', 'implementation', 'ready-for-agent', '01', 'open'],
      ['03', 'implementation', 'ready-for-human', '02', 'blocked'],
      ['03b', 'implementation', 'done', '01', 'resolved'],
      ['04', 'implementation', 'needs-info', '03 03b', 'blocked'],
    ]);
    // boxes under Comments are not acceptance boxes
    assert.deepEqual(json.tickets[0].checklist, { ticked: 2, total: 2 });
    assert.deepEqual(json.frontier, ['02']);
  });
});

test('blockers written as links, with a hash or a short number are still read, and status in any case', () => {
  withRepo('quirks', (dir) => {
    const { json } = run(dir, 'read', 'odd');
    assert.deepEqual(ticketFacts(json), [
      ['01', 'implementation', 'resolved', '', 'resolved'],
      ['02', 'implementation', 'open', '01 05b', 'open'],
      // boxes under a heading of their own are acceptance boxes too
      ['03', 'implementation', 'ready-for-agent', '', 'resolved'],
      ['05b', 'implementation', 'resolved', '', 'resolved'],
    ]);
  });
});

test('a fence closes only on a bare fence line, and a heading keeps a closing hash that is part of it', () => {
  withRepo('quirks', (dir) => {
    const { json } = run(dir, 'read', 'odd');
    const file = '.scratch/odd/issues/01-capital-status.md';
    assert.deepEqual(
      json.headings.filter((h) => h.file === file).map((h) => [h.text, h.line, h.end_line]),
      [
        ['01: Capital status', 1, 15],
        ['Question', 6, 12],
        ['Answer in C#', 13, 15],
      ],
    );
  });
});

test('the whole printed packet of each sample effort equals the expected one', () => {
  for (const [sample, effort] of [['wayfinder', 'trail'], ['implementation', 'build']]) {
    withRepo(sample, (dir) => {
      const expected = JSON.parse(readFileSync(join(here, 'expected', `${effort}.json`), 'utf8'));
      const { json } = run(dir, 'read', effort);
      assert.match(json.commit, /^[0-9a-f]{40}$/);
      assert.deepEqual({ ...json, commit: '<commit>' }, expected);
    });
  }
});

test('a file in the issues folder whose name has no ticket number is not a ticket', () => {
  withRepo('quirks', (dir) => {
    const { json } = run(dir, 'read', 'odd');
    assert.equal(json.tickets.some((t) => t.file.endsWith('README.md')), false);
    assert.equal(json.headings.some((h) => h.file === '.scratch/odd/issues/README.md'), true);
  });
});

test('files of an effort that git ignores are reported as uncommitted', () => {
  withRepo('wayfinder', (dir) => {
    writeFileSync(join(dir, '.gitignore'), '.scratch/hidden/\n');
    mkdirSync(join(dir, '.scratch/hidden/issues'), { recursive: true });
    writeFileSync(join(dir, '.scratch/hidden/issues/01-kept-out.md'), '# 01: Kept out\n\nStatus: open\n');
    const { json } = run(dir, 'read', 'hidden');
    assert.equal(json.dirty, true);
    assert.deepEqual(json.uncommitted, ['.scratch/hidden/issues/01-kept-out.md']);
  });
});

test('each heading carries its file and the line range of its section', () => {
  withRepo('wayfinder', (dir) => {
    const { json } = run(dir, 'read', 'trail');
    const file = '.scratch/trail/issues/01-first-question.md';
    assert.deepEqual(
      json.headings.filter((h) => h.file === file),
      [
        { file, level: 1, text: '01: First question', line: 1, end_line: 23 },
        { file, level: 2, text: 'Question', line: 8, end_line: 16 },
        // the fenced lines 12 to 15 hold no headings
        { file, level: 2, text: 'Answer', line: 17, end_line: 23 },
        { file, level: 3, text: 'Evidence', line: 21, end_line: 23 },
      ],
    );
    const files = [...new Set(json.headings.map((h) => h.file))];
    assert.deepEqual(files, [
      '.scratch/trail/issues/01-first-question.md',
      '.scratch/trail/issues/02-second-question.md',
      '.scratch/trail/issues/03-third-question.md',
      '.scratch/trail/issues/04-fourth-question.md',
      '.scratch/trail/issues/05-fifth-question.md',
      '.scratch/trail/map.md',
    ]);
  });
});

test('the packet records the commit and whether the effort differs from it', () => {
  withRepo('wayfinder', (dir) => {
    const head = git(dir, 'rev-parse', 'HEAD');
    const clean = run(dir, 'read', 'trail').json;
    assert.equal(clean.commit, head);
    assert.equal(clean.dirty, false);
    assert.deepEqual(clean.uncommitted, []);

    writeFileSync(join(dir, 'unrelated.txt'), 'outside the effort\n');
    assert.equal(run(dir, 'read', 'trail').json.dirty, false);

    writeFileSync(join(dir, '.scratch/trail/issues/06-new-question.md'), '# 06: New\n\nStatus: open\n');
    const dirty = run(dir, 'read', 'trail').json;
    assert.equal(dirty.commit, head);
    assert.equal(dirty.dirty, true);

    writeFileSync(join(dir, '.scratch/trail/map.md'), '# Map: changed\n');
    assert.deepEqual(run(dir, 'read', 'trail').json.uncommitted, [
      '.scratch/trail/issues/06-new-question.md',
      '.scratch/trail/map.md',
    ]);
  });
});

test('read writes no file', () => {
  withRepo('wayfinder', (dir) => {
    run(dir, 'read', 'trail');
    assert.equal(git(dir, 'status', '--porcelain'), '');
  });
});

test('read with no effort lists the efforts it can see', () => {
  withRepo('wayfinder', (dir) => {
    const { status, json } = run(dir, 'read');
    assert.equal(status, 0);
    assert.deepEqual(json, { efforts: [{ name: 'trail', tickets: 5, frontier: ['04', '05'] }] });
  });
});

test('an effort that does not exist is an error that names the efforts there are', () => {
  withRepo('wayfinder', (dir) => {
    const { status, json } = run(dir, 'read', 'nowhere');
    assert.equal(status, 2);
    assert.deepEqual(json, { error: 'no effort named "nowhere"', efforts: ['trail'] });
    // a path is not an effort name
    assert.equal(run(dir, 'read', '..').status, 2);
    assert.equal(run(dir, 'read', '.').status, 2);
  });
});

test("read exits cleanly on every effort of this repo's tracker and finds every ticket file", () => {
  const tracker = join(repoRoot, '.scratch');
  const efforts = run(repoRoot, 'read').json.efforts;
  assert.ok(efforts.length > 0);
  for (const { name } of efforts) {
    const { status, json } = run(repoRoot, 'read', name);
    assert.equal(status, 0, name);
    let onDisk = [];
    try {
      onDisk = readdirSync(join(tracker, name, 'issues')).filter((f) => /^\d.*\.md$/.test(f));
    } catch {}
    assert.deepEqual(
      json.tickets.map((t) => t.file).sort(),
      onDisk.map((f) => `.scratch/${name}/issues/${f}`).sort(),
      name,
    );
  }
});
