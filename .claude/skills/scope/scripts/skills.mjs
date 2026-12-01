// The skills read of the scope helper: reads a folder of skills and prints the
// skills packet as JSON: each skill, the skills it names, the tracker paths it
// mentions, and the skills named that are not installed. It opens each skill's
// SKILL.md and asks git two questions; it writes nothing.
//
//   node scope.mjs read --skills [<folder>]    (run from the repository root; default .claude/skills)
//
// Exit codes: 0 a packet was printed, 2 the request could not be answered.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const DEFAULT_FOLDER = '.claude/skills';
const SKILL_FILE = 'SKILL.md';
const SKILL_NAME = '[a-z][a-z0-9-]*';

// The four ways a skill names another. A slash command counts only when the
// name is an installed skill, since `/tmp` and `/clear` look the same; the other
// three say "skill" themselves, so they count for any name.
const SLASH_COMMAND = new RegExp(`(?<![\\w./~-])/(${SKILL_NAME})(?![\\w/-]|\\.\\w)`, 'g');
// "Skill tool" opens a hand-off: every quoted name up to the end of that sentence is a skill it calls.
// A full stop ends the sentence only before a capital or at the end of the line, not in `e.g.` or `v1.2`.
const SKILL_TOOL = /Skill tool\b(?:[^.]|\.(?!\s+[A-Z]|\s*$))*/g;
// The tool's own parameters are quoted too: `skill` set to "x" names x, and any other parameter and its value name nothing.
const OTHER_PARAMETER = /[`"'](?!skill[`"'])[a-z_]+[`"'] set to [`"'][^`"']*[`"']/g;
const SKILL_PARAMETER = /[`"']skill[`"'](?= set to)/g;
const QUOTED_NAME = new RegExp(`[\`"'](${SKILL_NAME})[\`"']`, 'g');
const NAMED_SKILL = new RegExp(`\`(${SKILL_NAME})\` skill\\b`, 'g');
// A path to another skill's file, as a skill writes it from its own folder or from the skills folder.
// Not a link to a skill kept somewhere on the web.
const SKILL_PATH = new RegExp(`(?<![\\w/])(?:\\.\\./|\\.claude/skills/)(${SKILL_NAME})/SKILL\\.md\\b`, 'g');
// A skill another line is about: its slash command or its name in backticks.
const SKILL_MENTION = new RegExp(`(?<![\\w./~-])/(${SKILL_NAME})(?![\\w/-]|\\.\\w)|\`(${SKILL_NAME})\``, 'g');

// The tracker and the domain docs: the files the project's skills pass work through.
// A skill that says "the issue tracker" means wherever the project keeps its tickets, so that counts as a root of its own.
const ISSUE_TRACKER = 'issue tracker';
const TRACKER_PATH = /(?<![\w/.-])(\.scratch(?:\/[^\s`'")\]]*)?|GLOSSARY\.md|docs\/(?:adr|agents)(?:\/[^\s`'")\]]*)?|issue tracker)(?![\w-])/gi;
const TRACKER_ROOTS = ['.scratch', 'GLOSSARY.md', 'docs/adr', 'docs/agents', ISSUE_TRACKER];
// What a line does with a path is read off the nearest of these words before it.
const ACCESS_WORDS = {
  read: ['read', 'reads', 'reading', 'see', 'consult', 'consults', 'follow', 'follows', 'use', 'uses', 'using', 'respect', 'fetch', 'fetches', 'load', 'loads', 'query', 'check', 'open', 'opens', 'parse', 'scan'],
  write: [
    'write', 'writes', 'written', 'writing', 'create', 'creates', 'creating', 'save', 'saves', 'saving', 'publish', 'publishes', 'publishing',
    'append', 'appends', 'appending', 'record', 'records', 'recording', 'update', 'updates', 'updating', 'updated', 'edit', 'edits', 'editing',
    'add', 'adds', 'adding', 'post', 'posts', 'posted',
  ],
};
const ACCESS_WORD = new RegExp(`\\b(${Object.values(ACCESS_WORDS).flat().join('|')})\\b`, 'gi');

const posix = (path) => path.split(sep).join('/');

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();
  } catch {
    return null;
  }
}

const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const INDENTED = /^(?: {4}|\t)\s*\S/;

/**
 * The lines of a markdown file. `fenced` marks a line inside a code block,
 * fenced or indented; `line` has every HTML comment blanked out, so a comment
 * names nothing and columns stay where they were.
 */
function markdownLines(text) {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  let fence = null;
  let commented = false;
  // An indented line is code only after a blank line, and not under a list item, where it continues the item.
  let previous = { blank: true, code: false };
  let underList = false;
  return lines.map((raw) => {
    const mark = raw.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && mark[2].trim() === '') fence = null;
      return { line: raw, fenced: true };
    }
    if (!commented && mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
      fence = mark[1];
      return { line: raw, fenced: true };
    }
    let line = '';
    for (let rest = raw; rest !== ''; ) {
      if (commented) {
        const close = rest.indexOf('-->');
        const cut = close === -1 ? rest.length : close + 3;
        line += ' '.repeat(cut);
        rest = rest.slice(cut);
        commented = close === -1;
      } else {
        // a comment mark inside a code span is text about comments, not a comment
        const open = rest.replace(/`[^`]*`/g, (span) => ' '.repeat(span.length)).indexOf('<!--');
        const cut = open === -1 ? rest.length : open;
        line += rest.slice(0, cut);
        rest = rest.slice(cut);
        commented = open !== -1;
      }
    }
    const blank = line.trim() === '';
    const code = !blank && INDENTED.test(line) && !underList && (previous.blank || previous.code);
    if (!blank && !code) underList = LIST_ITEM.test(line) || (underList && /^\s/.test(line));
    // a blank line inside an indented block does not end it
    previous = blank ? { blank: true, code: previous.code } : { blank: false, code };
    return { line, fenced: code };
  });
}

/** The frontmatter block at the top of a skill file: its line range and its fields. */
function frontmatterOf(lines) {
  if (lines[0]?.line.trim() !== '---') return null;
  const end = lines.findIndex(({ line }, index) => index > 0 && line.trim() === '---');
  if (end === -1) return null;
  const fields = {};
  let last = null;
  for (const { line } of lines.slice(1, end)) {
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) {
      last = field[1];
      // a block marker (`>`, `|`) says the value is on the lines below
      fields[last] = /^[>|][+-]?$/.test(field[2]) ? '' : field[2];
    } else if (last && /^\s+\S/.test(line)) {
      fields[last] = `${fields[last]} ${line.trim()}`.trim();
    }
  }
  return { fields, end_line: end + 1 };
}

/** A frontmatter value without its quotes and without a trailing ` # comment`. */
const unquoted = (value) => {
  const quoted = value.match(/^(["'])(.*?)\1\s*(?:#.*)?$/);
  return (quoted ? quoted[2] : value.replace(/\s+#.*$/, '')).trim();
};

/** The name, description and header lines of a skill. Without frontmatter the folder names it. */
function headOf(lines, folderName) {
  const frontmatter = frontmatterOf(lines);
  if (!frontmatter) return { name: folderName, description: null, header: { line: 1, end_line: 1 } };
  const { name, description } = frontmatter.fields;
  return {
    name: name ? unquoted(name) : folderName,
    description: description ? unquoted(description) : null,
    header: { line: 1, end_line: frontmatter.end_line },
  };
}

/** Every skill name a file names outside its code blocks, with the lines that name it. */
function namedIn(lines, installed) {
  const linesOf = new Map();
  lines.forEach(({ line, fenced }, index) => {
    if (fenced) return;
    const onLine = [
      ...[...line.matchAll(SLASH_COMMAND)].map((match) => match[1]).filter((name) => installed.has(name)),
      ...[...line.matchAll(SKILL_TOOL)].flatMap((sentence) =>
        [...sentence[0].replace(OTHER_PARAMETER, '').replace(SKILL_PARAMETER, '').matchAll(QUOTED_NAME)].map((match) => match[1]),
      ),
      ...[...line.matchAll(NAMED_SKILL)].map((match) => match[1]),
      ...[...line.matchAll(SKILL_PATH)].map((match) => match[1]),
    ];
    for (const name of new Set(onLine)) linesOf.set(name, [...(linesOf.get(name) ?? []), index + 1]);
  });
  return linesOf;
}

/**
 * What the nearest read or write word before a column says is done there, or
 * `mention`. A line that has named another skill by then is about that skill,
 * so what it says is done is not this skill's doing.
 */
function accessAt(line, column, others) {
  const aboutAnother = [...line.slice(0, column).matchAll(SKILL_MENTION)].some((match) => others.has(match[1] ?? match[2]));
  if (aboutAnother) return 'mention';
  // the word has to be in the path's own sentence: "Create the branch. If the issue tracker ..." creates no tracker file
  const sentence = line.slice(0, column).split(/[.!?]\s+(?=[A-Z`*])/).at(-1);
  const before = [...sentence.matchAll(ACCESS_WORD)].at(-1);
  if (!before) return 'mention';
  return ACCESS_WORDS.write.includes(before[1].toLowerCase()) ? 'write' : 'read';
}

function trackerPathsIn(lines, others) {
  const found = [];
  lines.forEach(({ line }, index) => {
    for (const match of line.matchAll(TRACKER_PATH)) {
      const path = match[1].toLowerCase() === ISSUE_TRACKER ? ISSUE_TRACKER : match[1].replace(/[.,;:]+$/, '');
      const root = TRACKER_ROOTS.find((candidate) => path === candidate || path.startsWith(`${candidate}/`));
      if (root) found.push({ path, line: index + 1, root, access: accessAt(line, match.index, others) });
    }
  });
  return found;
}

/** Of `files`, those that differ from the commit or are not in it. Null outside git. */
function uncommittedAmong(files, base) {
  const status = git(base, 'status', '--porcelain', '-z', '--untracked-files=all', '--ignored=matching', '--', ...files);
  if (status === null) return null;
  const changed = [];
  const entries = status.split('\0').filter(Boolean);
  for (let i = 0; i < entries.length; i += 1) {
    const path = entries[i].slice(3);
    // git names an ignored or untracked folder once, not its files
    changed.push(...(path.endsWith('/') ? files.filter((file) => file.startsWith(path)) : [path]));
    if (/[RC]/.test(entries[i].slice(0, 2))) i += 1; // a rename is followed by the path it came from
  }
  return files.filter((file) => changed.includes(file));
}

function skillsPacket(folder, cwd) {
  const dir = resolve(cwd, folder);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { output: { error: `no skills folder at ${folder}` }, exitCode: 2 };
  // Paths are given from the repository root, which is what a page cites.
  const base = git(dir, 'rev-parse', '--show-toplevel') ?? cwd;

  const read = readdirSync(dir, { withFileTypes: true })
    // a skill installed as a link to a folder elsewhere is a skill all the same
    .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink()) && existsSync(join(dir, entry.name, SKILL_FILE)))
    .map((entry) => {
      const path = join(dir, entry.name, SKILL_FILE);
      const lines = markdownLines(readFileSync(path, 'utf8'));
      return { file: posix(relative(base, path)), linked: entry.isSymbolicLink(), lines, ...headOf(lines, entry.name) };
    })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const installed = new Set(read.map((skill) => skill.name));

  const skills = read.map(({ name, file, description, header, lines }) => {
    const names = [...namedIn(lines, installed)]
      .filter(([named]) => named !== name) // a skill showing its own command hands work to no one
      .map(([named, at]) => ({ skill: named, line: at[0], lines: at, installed: installed.has(named) }))
      .sort((a, b) => (a.skill < b.skill ? -1 : 1));
    const others = new Set([...installed].filter((other) => other !== name));
    return { name, file, description, header, lines: lines.length, names, tracker_paths: trackerPathsIn(lines, others) };
  });
  for (const skill of skills) {
    skill.named_by = skills.filter((other) => other.names.some((named) => named.skill === skill.name)).map((other) => other.name);
  }
  const inChain = (skill) => skill.names.length > 0 || skill.named_by.length > 0 || skill.tracker_paths.length > 0;

  const files = skills.map((skill) => skill.file).sort();
  // git does not look past a link, so a linked skill's file cannot be pinned to the commit
  const linked = read.filter((skill) => skill.linked).map((skill) => skill.file);
  const changed = uncommittedAmong(files.filter((file) => !linked.includes(file)), base);
  const uncommitted = changed === null ? null : files.filter((file) => changed.includes(file) || linked.includes(file));
  return {
    output: {
      skills_folder: posix(relative(base, dir)),
      commit: git(dir, 'rev-parse', 'HEAD'),
      dirty: uncommitted === null ? null : uncommitted.length > 0,
      uncommitted: uncommitted ?? [],
      skills,
      chain: skills.filter(inChain).map((skill) => skill.name),
      outside_chain: skills.filter((skill) => !inChain(skill)).map((skill) => skill.name),
      files: skills.map((skill) => ({ path: skill.file, kind: 'skill', lines: skill.lines })).sort((a, b) => (a.path < b.path ? -1 : 1)),
      faults: skills.flatMap((skill) =>
        skill.names
          .filter((named) => !named.installed)
          .map((named) => ({
            kind: 'missing-skill',
            skill: skill.name,
            names: named.skill,
            file: skill.file,
            line: named.line,
            message: `${skill.name} names the skill "${named.skill}" at ${skill.file}:${named.line}, and no such skill is installed`,
          })),
      ),
    },
    exitCode: 0,
  };
}

/** Runs `read --skills` on what follows the flag and returns what to print and the exit code. */
export function readSkills(args, cwd = process.cwd()) {
  if (args.length > 1 || args[0]?.startsWith('--')) {
    return { output: { error: 'usage: scope.mjs read --skills [<folder>]' }, exitCode: 2 };
  }
  return skillsPacket(args[0] ?? DEFAULT_FOLDER, cwd);
}
