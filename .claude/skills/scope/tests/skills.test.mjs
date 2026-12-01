// Tests for the scope helper's `read --skills`. They run the command the way
// the skill does and look only at what it prints and its exit code. The sample
// folder `skills/chain` holds five small skills; one of them names a skill that
// is not there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { cwd, encoding: 'utf8' }).trim();

/** Copies the sample skills into a fresh folder as `.claude/skills`, committed unless told otherwise. */
function withSkills(body, { committed = true, sample = 'chain' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-skills-'));
  try {
    cpSync(join(here, 'skills', sample), join(dir, '.claude', 'skills'), { recursive: true });
    if (committed) {
      git(dir, 'init', '-q');
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', 'sample');
    }
    return body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [helper, ...args], { cwd, encoding: 'utf8' });
  return { status: result.status, json: JSON.parse(result.stdout) };
}

const read = (dir, ...args) => run(dir, 'read', '--skills', ...args);
const skill = (packet, name) => packet.skills.find((s) => s.name === name);

test('every skill folder is read with its name, description and frontmatter lines', () => {
  withSkills((dir) => {
    const { status, json } = read(dir);
    assert.equal(status, 0);
    assert.equal(json.skills_folder, '.claude/skills');
    assert.deepEqual(
      json.skills.map(({ name, file, description, header, lines }) => ({ name, file, description, header, lines })),
      [
        { name: 'build', file: '.claude/skills/build/SKILL.md', description: 'Implement one ticket: tests first.', header: { line: 1, end_line: 4 }, lines: 12 },
        { name: 'handoff', file: '.claude/skills/handoff/SKILL.md', description: 'Write a handoff document for a fresh session.', header: { line: 1, end_line: 4 }, lines: 8 },
        { name: 'paint', file: '.claude/skills/paint/SKILL.md', description: null, header: { line: 1, end_line: 1 }, lines: 3 },
        { name: 'plan', file: '.claude/skills/plan/SKILL.md', description: 'Turn a conversation into a spec and tickets.', header: { line: 1, end_line: 4 }, lines: 18 },
        { name: 'review', file: '.claude/skills/review/SKILL.md', description: 'Review a diff against the standards and the spec.', header: { line: 1, end_line: 4 }, lines: 12 },
      ],
    );
  });
});

test('a skill names another by slash command, by the Skill tool or as "the `x` skill", with the line', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'plan').names, [{ skill: 'build', line: 10, lines: [10, 18], installed: true }]);
    assert.deepEqual(skill(json, 'build').names, [
      { skill: 'lint', line: 10, lines: [10], installed: false },
      { skill: 'review', line: 8, lines: [8], installed: true },
    ]);
  });
});

test('one sentence can hand work to several skills through the Skill tool, and stops at its full stop', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'review').names, [
      { skill: 'build', line: 12, lines: [12], installed: true },
      { skill: 'plan', line: 10, lines: [10, 12], installed: true },
    ]);
    assert.deepEqual(skill(json, 'paint').named_by, []);
  });
});

test('a path, a fenced example, an ordinary word and the skill itself name no skill', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    // plan mentions a path through skills/review, a fenced /review and a "handoff document"; build says /build
    assert.deepEqual(skill(json, 'plan').names.map((n) => n.skill), ['build']);
    assert.deepEqual(skill(json, 'paint').names, []);
    assert.deepEqual(skill(json, 'handoff').named_by, []);
    assert.deepEqual(skill(json, 'build').named_by, ['plan', 'review']);
  });
});

test('the tracker paths a skill mentions are listed with their line, root and what the line does with them', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'plan').tracker_paths, [
      { path: '.scratch/<feature>/spec.md', line: 8, root: '.scratch', access: 'write' },
      { path: '.scratch/<feature>/issues/', line: 8, root: '.scratch', access: 'write' },
      { path: 'GLOSSARY.md', line: 10, root: 'GLOSSARY.md', access: 'read' },
    ]);
    assert.deepEqual(skill(json, 'build').tracker_paths, [
      { path: '.scratch/', line: 8, root: '.scratch', access: 'read' },
      { path: 'docs/adr/', line: 10, root: 'docs/adr', access: 'read' },
    ]);
    assert.deepEqual(skill(json, 'review').tracker_paths, [
      { path: 'GLOSSARY.md', line: 8, root: 'GLOSSARY.md', access: 'read' },
      { path: 'docs/agents/issue-tracker.md', line: 8, root: 'docs/agents', access: 'read' },
    ]);
    assert.deepEqual(skill(json, 'paint').tracker_paths, []);
  });
});

test('the chain is the skills that name, are named or mention the tracker; the rest are counted out', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    assert.deepEqual(json.chain, ['build', 'plan', 'review']);
    assert.deepEqual(json.outside_chain, ['handoff', 'paint']);
  });
});

test('a skill that names a skill which is not installed is a fault, and the packet is still printed', () => {
  withSkills((dir) => {
    const { status, json } = read(dir);
    assert.equal(status, 0);
    assert.deepEqual(json.faults, [
      {
        kind: 'missing-skill',
        skill: 'build',
        names: 'lint',
        file: '.claude/skills/build/SKILL.md',
        line: 10,
        message: 'build names the skill "lint" at .claude/skills/build/SKILL.md:10, and no such skill is installed',
      },
    ]);
  });
});

test('a committed folder is clean, and a changed skill file is listed as uncommitted', () => {
  withSkills((dir) => {
    const clean = read(dir).json;
    assert.equal(clean.commit, git(dir, 'rev-parse', 'HEAD'));
    assert.equal(clean.dirty, false);
    assert.deepEqual(clean.uncommitted, []);
    appendFileSync(join(dir, '.claude/skills/paint/SKILL.md'), '\nMore.\n');
    const changed = read(dir).json;
    assert.equal(changed.dirty, true);
    assert.deepEqual(changed.uncommitted, ['.claude/skills/paint/SKILL.md']);
  });
});

test('outside git the packet has no commit', () => {
  withSkills(
    (dir) => {
      const { status, json } = read(dir);
      assert.equal(status, 0);
      assert.equal(json.commit, null);
      assert.equal(json.dirty, null);
    },
    { committed: false },
  );
});

test('every markdown file read is listed with its line count, so a page can cite it', () => {
  withSkills((dir) => {
    const { json } = read(dir);
    assert.deepEqual(json.files, [
      { path: '.claude/skills/build/SKILL.md', kind: 'skill', lines: 12 },
      { path: '.claude/skills/handoff/SKILL.md', kind: 'skill', lines: 8 },
      { path: '.claude/skills/paint/SKILL.md', kind: 'skill', lines: 3 },
      { path: '.claude/skills/plan/SKILL.md', kind: 'skill', lines: 18 },
      { path: '.claude/skills/review/SKILL.md', kind: 'skill', lines: 12 },
    ]);
  });
});

test('a skills folder can be named, and one that does not exist is a request that cannot be answered', () => {
  withSkills((dir) => {
    assert.equal(read(dir, '.claude/skills').json.skills.length, 5);
    const missing = read(dir, 'no/such/folder');
    assert.equal(missing.status, 2);
    assert.equal(missing.json.error, 'no skills folder at no/such/folder');
  });
});

test('the effort read is unchanged by the skills read', () => {
  withSkills((dir) => {
    assert.deepEqual(run(dir, 'read').json, { efforts: [] });
  });
});

// The sample folder `skills/odd` holds three skills written in the ways that are easy to misread.
const odd = (body) => withSkills(body, { sample: 'odd' });

test('a quoted name and a trailing comment in the frontmatter leave the bare name', () => {
  odd((dir) => {
    assert.deepEqual(read(dir).json.skills.map((s) => s.name), ['alpha', 'beta', 'gamma']);
  });
});

test('in a Skill tool sentence a parameter and the value of another parameter name no skill', () => {
  odd((dir) => {
    const names = skill(read(dir).json, 'alpha').names.map((named) => named.skill);
    assert.deepEqual(names, ['beta', 'gamma', 'zeta']);
  });
});

test('a Skill tool sentence runs past a full stop inside a word, and a path to another SKILL.md names that skill', () => {
  odd((dir) => {
    const { names } = skill(read(dir).json, 'alpha');
    assert.deepEqual(names.find((named) => named.skill === 'gamma'), { skill: 'gamma', line: 10, lines: [10, 21], installed: true });
    assert.deepEqual(names.find((named) => named.skill === 'zeta'), { skill: 'zeta', line: 21, lines: [21], installed: false });
  });
});

test('an indented code block and an HTML comment name no skill, and an indented line under a list item still does', () => {
  odd((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'alpha').names.find((named) => named.skill === 'beta'), { skill: 'beta', line: 8, lines: [8], installed: true });
    assert.deepEqual(json.faults.map((fault) => fault.names), ['zeta']);
    assert.deepEqual(skill(json, 'beta').names, [{ skill: 'gamma', line: 14, lines: [14], installed: true }]);
  });
});

test('a longer word that begins like a tracker path is not one', () => {
  odd((dir) => {
    assert.deepEqual(skill(read(dir).json, 'alpha').tracker_paths, [{ path: 'docs/adr', line: 12, root: 'docs/adr', access: 'mention' }]);
  });
});

test('a path on a line about other skills is a mention, "updating" is a write, and the issue tracker is a tracker file', () => {
  odd((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'beta').tracker_paths, [
      { path: '.scratch/', line: 8, root: '.scratch', access: 'mention' },
      { path: 'GLOSSARY.md', line: 8, root: 'GLOSSARY.md', access: 'mention' },
      { path: 'issue tracker', line: 10, root: 'issue tracker', access: 'write' },
    ]);
    assert.deepEqual(skill(json, 'gamma').tracker_paths, [
      { path: 'GLOSSARY.md', line: 8, root: 'GLOSSARY.md', access: 'write' },
      { path: 'issue tracker', line: 10, root: 'issue tracker', access: 'mention' },
    ]);
  });
});

test('a read or write word in an earlier sentence says nothing about the path, and a web link to a SKILL.md names no skill', () => {
  odd((dir) => {
    const { json } = read(dir);
    assert.deepEqual(skill(json, 'gamma').tracker_paths[1], { path: 'issue tracker', line: 10, root: 'issue tracker', access: 'mention' });
    assert.deepEqual(skill(json, 'gamma').names, []);
  });
});

test('a skill folder that is a symbolic link is read, and its file counts as uncommitted', () => {
  odd((dir) => {
    const elsewhere = join(dir, 'elsewhere', 'linked');
    mkdirSync(elsewhere, { recursive: true });
    writeFileSync(join(elsewhere, 'SKILL.md'), '---\nname: linked\ndescription: Lives elsewhere.\n---\n\nRun `/alpha` next.\n');
    symlinkSync(elsewhere, join(dir, '.claude', 'skills', 'linked'));
    const { status, json } = read(dir);
    assert.equal(status, 0);
    assert.deepEqual(skill(json, 'linked').names, [{ skill: 'alpha', line: 6, lines: [6], installed: true }]);
    assert.equal(json.commit.length, 40);
    assert.deepEqual(json.uncommitted, ['.claude/skills/linked/SKILL.md']);
  });
});
