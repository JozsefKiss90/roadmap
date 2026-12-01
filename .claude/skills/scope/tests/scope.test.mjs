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
      links: [
        { line: 6, text: 'a sample trail', target: '../map.md', path: '.scratch/trail/map.md', fragment: null, ticket: null },
      ],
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

// --- the whole effort: map, specs, links, other files (ticket 03) ---

test('an effort with several spec files is read as having several specs, each with its status and links', () => {
  withRepo('whole', (dir) => {
    const { status, json } = run(dir, 'read', 'two-specs');
    assert.equal(status, 0);
    assert.equal(json.wayfinding_map, null);
    assert.deepEqual(json.faults, []);
    assert.deepEqual(json.specs, [
      {
        file: '.scratch/two-specs/spec-engine.md',
        title: 'Spec: the engine',
        status: 'needs-triage',
        links: [],
      },
      {
        file: '.scratch/two-specs/spec.md',
        title: 'Spec: the main one',
        status: 'ready-for-agent',
        links: [
          {
            line: 7,
            text: 'the engine spec',
            target: 'spec-engine.md#interface',
            path: '.scratch/two-specs/spec-engine.md',
            fragment: 'interface',
            ticket: null,
          },
          {
            line: 7,
            text: 'ticket 01',
            target: 'issues/01-only-ticket.md',
            path: '.scratch/two-specs/issues/01-only-ticket.md',
            fragment: null,
            ticket: '01',
          },
        ],
      },
    ]);
  });
});

test("a ticket's links are read from markdown links, resolved against its own file; code is not a link", () => {
  withRepo('whole', (dir) => {
    const { json } = run(dir, 'read', 'two-specs');
    assert.deepEqual(json.tickets[0].links, [
      {
        line: 9,
        text: 'the main spec',
        target: '../spec.md#problem',
        path: '.scratch/two-specs/spec.md',
        fragment: 'problem',
        ticket: null,
      },
      // an outside address is recorded and never checked
      { line: 9, text: 'an outside page', target: 'https://example.com/x', path: null, fragment: null, ticket: null },
    ]);
  });
});

test('every file of the effort is listed by path and kind, and only markdown is opened', () => {
  withRepo('whole', (dir) => {
    const { status, json } = run(dir, 'read', 'with-pdf');
    assert.equal(status, 0);
    assert.deepEqual(json.files, [
      { path: '.scratch/with-pdf/data.json', kind: 'other', lines: null },
      { path: '.scratch/with-pdf/diagram.png', kind: 'image', lines: null },
      { path: '.scratch/with-pdf/issues/01-read-the-report.md', kind: 'ticket', lines: 7 },
      { path: '.scratch/with-pdf/report.pdf', kind: 'pdf', lines: null },
    ]);
    // installed packages inside an effort are not its files
    mkdirSync(join(dir, '.scratch/with-pdf/demo/node_modules/pkg'), { recursive: true });
    writeFileSync(join(dir, '.scratch/with-pdf/demo/node_modules/pkg/README.md'), '# Pkg\n');
    assert.equal(run(dir, 'read', 'with-pdf').json.files.length, 4);
    // a link to the PDF is a link to a file that exists
    assert.deepEqual(json.faults, []);
    assert.equal(json.headings.some((h) => h.file.endsWith('.pdf')), false);
    assert.deepEqual(
      run(dir, 'read', 'two-specs').json.files.map((f) => [f.path.replace('.scratch/two-specs/', ''), f.kind, f.lines]),
      [
        ['issues/01-only-ticket.md', 'ticket', 9],
        ['notes/aside.md', 'markdown', 3],
        ['spec-engine.md', 'spec', 7],
        ['spec.md', 'spec', 7],
      ],
    );
  });
});

test('the wayfinding map is read with its sections and each "decisions so far" line tied to its ticket', () => {
  withRepo('wayfinder', (dir) => {
    const { json } = run(dir, 'read', 'trail');
    assert.deepEqual(json.wayfinding_map, {
      file: '.scratch/trail/map.md',
      title: 'Map: a sample trail',
      sections: [
        { text: 'Destination', line: 5, end_line: 8 },
        { text: 'Decisions so far', line: 9, end_line: 11 },
      ],
      decisions: [{ line: 11, title: 'First question', ticket: '01' }],
      links: [
        {
          line: 11,
          text: 'First question',
          target: 'issues/01-first-question.md',
          path: '.scratch/trail/issues/01-first-question.md',
          fragment: null,
          ticket: '01',
        },
      ],
    });
    assert.deepEqual(json.specs, []);
    assert.deepEqual(json.faults, []);
  });
});

// --- faults (ticket 03) ---

test('a blocker that names no ticket is a fault, and its ticket stays blocked', () => {
  withRepo('faults', (dir) => {
    const { status, json } = run(dir, 'read', 'missing-blocker');
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      {
        kind: 'missing-blocker',
        message: 'ticket 02 is blocked by 07, which is not a ticket of this effort',
        tickets: ['02'],
        blocker: '07',
      },
    ]);
    assert.equal(json.tickets[1].state, 'blocked');
    assert.deepEqual(json.frontier, ['01']);
  });
});

test('a blocking cycle is a fault that names the tickets in it', () => {
  withRepo('faults', (dir) => {
    const { status, json } = run(dir, 'read', 'cycle');
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      {
        kind: 'blocking-cycle',
        message: 'tickets 01, 02 and 03 block each other in a cycle',
        tickets: ['01', '02', '03'],
      },
    ]);
    // 05 waits on the cycle but is not in it
    assert.deepEqual(json.frontier, ['04']);
  });
});

test('two tickets with one number are a fault that names both files', () => {
  withRepo('faults', (dir) => {
    const { status, json } = run(dir, 'read', 'duplicate');
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      {
        kind: 'duplicate-number',
        message: '2 tickets share the number 02',
        tickets: ['02'],
        files: ['.scratch/duplicate/issues/02-one-of-two.md', '.scratch/duplicate/issues/02-other-of-two.md'],
      },
    ]);
    assert.equal(json.tickets.length, 3);
  });
});

test('a missing status and an unknown status are faults, and the unknown one is kept as written', () => {
  withRepo('faults', (dir) => {
    const { status, json } = run(dir, 'read', 'status');
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      { kind: 'status', message: 'ticket 01 has no status line', tickets: ['01'], status: null },
      {
        kind: 'status',
        message: 'ticket 02 has the status "done", which is not a known status',
        tickets: ['02'],
        status: 'done',
      },
      {
        kind: 'status',
        message: 'ticket 03 has the status "In Progress", which is not a known status',
        tickets: ['03'],
        status: 'In Progress',
      },
    ]);
    assert.deepEqual(ticketFacts(json), [
      ['01', 'implementation', null, '', 'open'],
      // `done` is not a known status, yet it still closes the ticket
      ['02', 'implementation', 'done', '', 'resolved'],
      ['03', 'implementation', 'In Progress', '02', 'open'],
      ['04', 'implementation', 'open', '', 'open'],
    ]);
  });
});

test('a link to a file or heading that does not exist is a fault; fenced and commented links are not read', () => {
  withRepo('faults', (dir) => {
    writeFileSync(join(dir, 'GLOSSARY.md'), '# Glossary\n\n### Scope pages\n\nTerms.\n');
    const { status, json } = run(dir, 'read', 'dead-link');
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      {
        kind: 'dead-link',
        message: '.scratch/dead-link/issues/01-first.md:10 links to ../map.md#no-such-heading: no such heading',
        tickets: ['01'],
        file: '.scratch/dead-link/issues/01-first.md',
        line: 10,
        target: '../map.md#no-such-heading',
        reason: 'no such heading',
      },
      {
        kind: 'dead-link',
        message: '.scratch/dead-link/issues/01-first.md:10 links to ../../../GLOSSARY.md#lens: no such heading',
        tickets: ['01'],
        file: '.scratch/dead-link/issues/01-first.md',
        line: 10,
        target: '../../../GLOSSARY.md#lens',
        reason: 'no such heading',
      },
      {
        kind: 'dead-link',
        message: '.scratch/dead-link/map.md:11 links to notes.md: no such file',
        tickets: [],
        file: '.scratch/dead-link/map.md',
        line: 11,
        target: 'notes.md',
        reason: 'no such file',
      },
      {
        kind: 'dead-link',
        message: '.scratch/dead-link/map.md:12 links to issues/09-gone.md: no such file',
        tickets: [],
        file: '.scratch/dead-link/map.md',
        line: 12,
        target: 'issues/09-gone.md',
        reason: 'no such file',
      },
    ]);
    assert.deepEqual(json.wayfinding_map.decisions, [
      { line: 11, title: 'First', ticket: '01' },
      // a line whose link reaches no ticket is still a decision line
      { line: 12, title: 'Gone', ticket: null },
      { line: 13, title: null, ticket: null },
    ]);
    assert.deepEqual(
      json.tickets[0].links.map((l) => [l.target, l.path, l.fragment]),
      [
        ['../map.md#decisions-so-far', '.scratch/dead-link/map.md', 'decisions-so-far'],
        ['#answer', '.scratch/dead-link/issues/01-first.md', 'answer'],
        ['../../../GLOSSARY.md#scope-pages', 'GLOSSARY.md', 'scope-pages'],
        ['../map.md#L3-L5', '.scratch/dead-link/map.md', 'L3-L5'],
        ['../map.md#no-such-heading', '.scratch/dead-link/map.md', 'no-such-heading'],
        ['../../../GLOSSARY.md#lens', 'GLOSSARY.md', 'lens'],
      ],
    );
  });
});

/** Writes an effort's files into a repo made by `repoWith`, uncommitted. */
function writeEffort(dir, name, files) {
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, '.scratch', name, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
}
const ticket = (number, title, lines) => `# ${number}: ${title}\n\n${lines.join('\n')}\n`;
const deadLinks = (packet) => packet.faults.filter((f) => f.kind === 'dead-link').map((f) => f.target);

test('tickets sharing a number each keep their own state, and the number blocks until all of them are resolved', () => {
  withRepo('wayfinder', (dir) => {
    writeEffort(dir, 'twins', {
      'issues/02-one.md': ticket('02', 'One', ['Status: resolved']),
      'issues/02-two.md': ticket('02', 'Two', ['Status: open', 'Blocked by: 03']),
      'issues/03-three.md': ticket('03', 'Three', ['Status: open', 'Blocked by: 02']),
    });
    const { json } = run(dir, 'read', 'twins');
    assert.deepEqual(json.tickets.map((t) => [t.slug, t.state]), [['one', 'resolved'], ['two', 'blocked'], ['three', 'blocked']]);
    assert.deepEqual(json.frontier, []);
    assert.deepEqual(json.faults.filter((f) => f.kind === 'blocking-cycle').map((f) => f.tickets), [['02', '03']]);
  });
});

test('the uncommitted list of an effort in an ignored tracker holds no other effort', () => {
  withRepo('wayfinder', (dir) => {
    writeFileSync(join(dir, '.gitignore'), '.scratch/\n');
    git(dir, 'rm', '-r', '-q', '--cached', '.scratch');
    writeEffort(dir, 'other', { 'issues/01-x.md': ticket('01', 'X', ['Status: open']) });
    const { json } = run(dir, 'read', 'other');
    assert.deepEqual(json.uncommitted, ['.scratch/other/issues/01-x.md']);
  });
});

test('links are read past code spans, round brackets in a target and an image inside the link text', () => {
  withRepo('wayfinder', (dir) => {
    writeEffort(dir, 'links', {
      'foo_(bar).md': '# Foo\n\n## The _big_ thing\n\n## Café\n',
      'issues/01-a.md': ticket('01', 'A', [
        'Status: open',
        '',
        'Use `<!--` to open a comment. See [gone](nowhere.md).',
        '```sh``` is a code span, not a fence. See [also gone](nowhere-2.md).',
        '[kept](../foo_(bar).md) and [![alt](../foo_(bar).md)](missing.md).',
        '[big](../foo_(bar).md#the-big-thing) and [cafe](../foo_(bar).md#caf%C3%A9).',
      ]),
    });
    const { json } = run(dir, 'read', 'links');
    assert.deepEqual(deadLinks(json), ['nowhere.md', 'nowhere-2.md', 'missing.md']);
  });
});

test('a blocker list keeps ticket numbers in either case and takes no number out of a date', () => {
  withRepo('wayfinder', (dir) => {
    writeEffort(dir, 'dated', {
      'issues/04b-b.md': ticket('04b', 'B', ['Status: resolved']),
      'issues/05-c.md': ticket('05', 'C', ['Status: open', 'Blocked by: 04B, after 2026-05-01']),
    });
    const { json } = run(dir, 'read', 'dated');
    assert.deepEqual(json.tickets[1].blockers, ['04b']);
    assert.deepEqual(json.faults, []);
  });
});
