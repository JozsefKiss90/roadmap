#!/usr/bin/env node
// The scope helper: reads one effort of the local markdown issue tracker and
// prints its scope packet as JSON. It reads files and asks git two questions;
// it writes nothing and needs nothing beyond Node.
//
//   node scope.mjs read [<effort>]    (run from the repository root)
//   node scope.mjs drift <effort> <graph.json> [--glossary <path>]    (see drift.mjs)
//   node scope.mjs read --skills [<folder>]    (the skills packet; see skills.mjs)
//   node scope.mjs ticket <packet.json> <number> [<graph.json>]    (one ticket's scope; see ticket.mjs)
//   node scope.mjs blast <packet.json> <graph.json> <concept>    (a concept's blast radius; see blast.mjs)
//   node scope.mjs trace <packet.json> [<number>] [<graph.json>]    (a decision's trace; see trace.mjs)
//
//   node scope.mjs check <candidate.json> <packet.json> [<graph.json>] [--page <page>] [--ticket <number>] [--concept <name>]    (see check.mjs)
//
// Exit codes of `read`: 0 a packet (or the list of efforts) was printed, 2 the
// request could not be answered (the JSON printed has an `error`). Each other
// subcommand gives its own in its file.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, posix as posixPath, relative, resolve, sep } from 'node:path';
import { blast } from './blast.mjs';
import { check } from './check.mjs';
import { drift } from './drift.mjs';
import { readSkills } from './skills.mjs';
import { ticket } from './ticket.mjs';
import { trace } from './trace.mjs';

// Statuses that close a ticket whatever its boxes say. `done` and `wontfix`
// are how implementation tickets in this tracker are closed by hand.
const CLOSING_STATUSES = ['resolved', 'done', 'wontfix'];
const IMPLEMENTATION = 'implementation';
// The wayfinder states and the five triage roles. Any other status is kept as written and reported.
const KNOWN_STATUSES = [
  'open', 'claimed', 'resolved',
  'needs-triage', 'needs-info', 'ready-for-agent', 'ready-for-human', 'wontfix',
];
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.avif', '.bmp', '.ico'];

class RequestError extends Error {
  constructor(message, detail = {}) {
    super(message);
    this.detail = detail;
  }
}

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();
  } catch {
    return null;
  }
}

const posix = (path) => path.split(sep).join('/');

/** Markdown lines with the lines inside fenced code blocks marked. */
function markdownLines(text) {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  let fence = null;
  return lines.map((line) => {
    const mark = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      // a closing fence is at least as long as the opening one and has nothing after it
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && mark[2].trim() === '') fence = null;
      return { line, fenced: true };
    }
    // an opening fence of backticks has none after it: "```sh``` text" is a code span
    if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
      fence = mark[1];
      return { line, fenced: true };
    }
    return { line, fenced: false };
  });
}

/** Every heading with the line range of its section: up to the next heading of its level or above. */
function headingsOf(lines, file) {
  const headings = [];
  lines.forEach(({ line, fenced }, index) => {
    const match = !fenced && line.match(/^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/);
    if (match) headings.push({ file, level: match[1].length, text: match[2], line: index + 1 });
  });
  return headings.map((heading, i) => {
    const next = headings.slice(i + 1).find((later) => later.level <= heading.level);
    return { ...heading, end_line: next ? next.line - 1 : lines.length };
  });
}

/** How many lines come before the first second-level heading. */
function headLength(lines) {
  const end = lines.findIndex(({ line, fenced }) => !fenced && /^##\s/.test(line));
  return end === -1 ? lines.length : end;
}

/** The lines before the first second-level heading, where header fields and acceptance boxes live. */
function headOf(lines) {
  return lines.slice(0, headLength(lines)).filter(({ fenced }) => !fenced).map(({ line }) => line);
}

/** The line range of the header: the title down to the line before the first second-level heading. */
function headerRange(lines) {
  let last = headLength(lines);
  while (last > 1 && lines[last - 1].line.trim() === '') last -= 1;
  return { line: 1, end_line: Math.max(last, 1) };
}

/** A header field in the plain form (`Status: open`) or the bold form (`**Status:** open`). */
function field(head, name) {
  const pattern = new RegExp(`^(?:\\*\\*)?${name}:(?:\\*\\*)?\\s*(.*?)\\s*$`, 'i');
  for (const line of head) {
    const match = line.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/** A one-word header value, without emphasis marks, a remark in brackets or a closing full stop. */
const word = (value) =>
  value === null ? null : value.replace(/[`*]/g, '').replace(/\([^)]*\)/g, '').trim().replace(/\.$/, '').trim();

/** A status as the packet holds it: the known word when it is one, otherwise the value as written. */
function statusOf(value) {
  if (value === null || value.trim() === '') return null;
  const known = word(value).toLowerCase();
  return KNOWN_STATUSES.includes(known) || CLOSING_STATUSES.includes(known) ? known : value;
}

/**
 * Inline markdown links and images, outside fenced code, code spans and HTML
 * comments. Reference-style links are not read.
 */
const CODE_SPAN = /(`+).*?\1/g;
// link text may hold one level of square brackets, a target one level of round ones
const INLINE_LINK = /!?\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*(<[^>]*>|(?:[^\s()]|\([^\s()]*\))+)(?:\s+[^)]*)?\)/g;

function rawLinksOf(lines) {
  const links = [];
  let commented = false;
  lines.forEach(({ line, fenced }, index) => {
    if (fenced) return;
    let visible = '';
    // code spans go first, so that a comment mark quoted in one opens no comment
    let rest = commented ? line : line.replace(CODE_SPAN, '');
    while (rest !== '') {
      const at = rest.indexOf(commented ? '-->' : '<!--');
      if (!commented) visible += at === -1 ? rest : rest.slice(0, at);
      if (at === -1) break;
      rest = rest.slice(at + (commented ? 3 : 4));
      commented = !commented;
    }
    const take = (text) => {
      for (const match of text.matchAll(INLINE_LINK)) {
        take(match[1]); // an image inside the link text is a link too
        links.push({ line: index + 1, text: match[1], target: match[2].replace(/^<|>$/g, '') });
      }
    };
    take(visible.replace(CODE_SPAN, ''));
  });
  return links;
}

/** The anchors a markdown file's headings get on GitHub: lower case, punctuation dropped, a count on repeats. */
function anchorsOf(headings) {
  const seen = new Map();
  return headings.map(({ text }) => {
    const anchor = text
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      // emphasis marks around words are not part of the anchor; an underscore inside a word is
      .replace(/(^|[\s(])([*_]{1,3})(\S(?:.*?\S)?)\2(?=$|[\s).,;:!?])/g, '$1$3')
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
      .replace(/ /g, '-');
    const count = seen.get(anchor) ?? 0;
    seen.set(anchor, count + 1);
    return count === 0 ? anchor : `${anchor}-${count}`;
  });
}

/**
 * Where a link points: a path from the repository root and a fragment. A
 * relative target is resolved against the file it is in, a target that starts
 * with a slash against the repository root. An address with a scheme has no path.
 */
function resolveLink(link, file) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(link.target)) return { ...link, path: null, fragment: null };
  const hash = link.target.indexOf('#');
  let fragment = hash === -1 ? null : link.target.slice(hash + 1);
  try {
    fragment = fragment === null ? null : decodeURIComponent(fragment);
  } catch {}
  let target = (hash === -1 ? link.target : link.target.slice(0, hash)).replace(/\?.*$/, '');
  try {
    target = decodeURIComponent(target);
  } catch {}
  let path = file;
  if (target.startsWith('/')) path = posixPath.normalize(target.slice(1));
  else if (target !== '') path = posixPath.normalize(posixPath.join(posixPath.dirname(file), target));
  return { ...link, path, fragment };
}

const TICKET_NUMBER = /\d+[a-z]?/;

/** A ticket number as the tracker writes it: at least two digits, then an optional letter. */
function ticketNumber(text) {
  const [, digits, letter] = text.match(/^(\d+)([a-z]?)$/);
  return digits.padStart(2, '0') + letter;
}

/**
 * Ticket numbers from a `Blocked by` value. `none`, with any trailing text,
 * means no blockers. Text in brackets is a remark or a link target, not a blocker.
 */
function blockersOf(value) {
  if (value === null || /^none\b/i.test(value)) return [];
  // up to three digits standing alone: a year or a part of a date is no ticket
  const found = value.replace(/\([^)]*\)/g, '').match(/(?<![\w-])\d{1,3}[a-z]?(?![\w-])/gi) ?? [];
  return [...new Set(found.map((text) => ticketNumber(text.toLowerCase())))];
}

/** The acceptance boxes: every task-list box above the ticket's comments. */
function checklistOf(lines) {
  const comments = lines.findIndex(({ line, fenced }) => !fenced && /^##\s+Comments\s*$/i.test(line));
  const body = (comments === -1 ? lines : lines.slice(0, comments)).filter(({ fenced }) => !fenced).map(({ line }) => line);
  const boxes = body.map((line) => line.match(/^\s*[-*]\s+\[([ xX])\]/)).filter(Boolean);
  return { ticked: boxes.filter((box) => box[1] !== ' ').length, total: boxes.length };
}

function compareNumbers(a, b) {
  return parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b);
}

function ticketOf(fileName, file, lines) {
  const name = fileName.replace(/\.md$/, '');
  const [, number, slug] = name.match(new RegExp(`^(${TICKET_NUMBER.source})-(.+)$`));
  const head = headOf(lines);
  const titleLine = head.find((line) => /^#\s/.test(line)) ?? '';
  const title = titleLine.replace(/^#\s+/, '').replace(/^\d+[a-z]?:\s*/, '').trim();
  return {
    number: ticketNumber(number),
    slug,
    title: title || slug,
    file,
    header: headerRange(lines),
    type: word(field(head, 'Type'))?.toLowerCase() || IMPLEMENTATION,
    status: statusOf(field(head, 'Status')),
    blockers: blockersOf(field(head, 'Blocked by')),
    checklist: checklistOf(lines),
  };
}

/**
 * Where a ticket stands. An implementation ticket in this tracker keeps its
 * triage status when the work is done, so ticked acceptance boxes close it too.
 */
function isResolved(ticket) {
  if (CLOSING_STATUSES.includes(ticket.status)) return true; // an unknown status is never a closing one
  const { ticked, total } = ticket.checklist;
  return ticket.type === IMPLEMENTATION && total > 0 && ticked === total;
}

function withStates(tickets) {
  // tickets can share a number in a faulty effort: the number stops blocking once all of them are resolved
  const unresolved = new Set(tickets.filter((ticket) => !isResolved(ticket)).map((ticket) => ticket.number));
  const resolved = new Set(tickets.map((ticket) => ticket.number).filter((number) => !unresolved.has(number)));
  return tickets.map((ticket) => {
    let state = 'open';
    if (isResolved(ticket)) state = 'resolved';
    else if (ticket.status === 'claimed') state = 'claimed';
    else if (ticket.blockers.some((blocker) => !resolved.has(blocker))) state = 'blocked';
    return { ...ticket, state };
  });
}

/** Sets of tickets that block each other in a cycle, each in number order. */
function blockingCycles(tickets) {
  const blockers = new Map();
  for (const ticket of tickets) blockers.set(ticket.number, [...(blockers.get(ticket.number) ?? []), ...ticket.blockers]);
  const reaches = (from, to, seen = new Set()) =>
    (blockers.get(from) ?? []).some((next) => {
      if (next === to) return true;
      if (seen.has(next)) return false;
      seen.add(next);
      return reaches(next, to, seen);
    });
  const cycles = [];
  const placed = new Set();
  for (const number of blockers.keys()) {
    if (placed.has(number) || !reaches(number, number)) continue;
    // tickets on a cycle with this one: each reaches the other
    const cycle = [...blockers.keys()].filter((other) => other === number || (reaches(number, other) && reaches(other, number)));
    cycle.forEach((member) => placed.add(member));
    cycles.push(cycle.sort(compareNumbers));
  }
  return cycles;
}

const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** What is wrong with the effort. A fault is reported, never a reason to stop reading. */
function faultsOf(tickets, linked, deadLinkReason) {
  const faults = [];
  const numbers = new Set(tickets.map((ticket) => ticket.number));
  for (const ticket of tickets) {
    for (const blocker of ticket.blockers.filter((number) => !numbers.has(number))) {
      faults.push({
        kind: 'missing-blocker',
        message: `ticket ${ticket.number} is blocked by ${blocker}, which is not a ticket of this effort`,
        tickets: [ticket.number],
        blocker,
      });
    }
  }
  for (const cycle of blockingCycles(tickets)) {
    const message =
      cycle.length === 1 ? `ticket ${cycle[0]} is blocked by itself` : `tickets ${listed(cycle)} block each other in a cycle`;
    faults.push({ kind: 'blocking-cycle', message, tickets: cycle });
  }
  for (const number of numbers) {
    const sharing = tickets.filter((ticket) => ticket.number === number);
    if (sharing.length > 1) {
      faults.push({
        kind: 'duplicate-number',
        message: `${sharing.length} tickets share the number ${number}`,
        tickets: [number],
        files: sharing.map((ticket) => ticket.file),
      });
    }
  }
  for (const ticket of tickets) {
    if (KNOWN_STATUSES.includes(ticket.status)) continue;
    const message =
      ticket.status === null
        ? `ticket ${ticket.number} has no status line`
        : `ticket ${ticket.number} has the status "${ticket.status}", which is not a known status`;
    faults.push({ kind: 'status', message, tickets: [ticket.number], status: ticket.status });
  }
  for (const { file, ticket, links } of linked) {
    for (const link of links) {
      const reason = deadLinkReason(link);
      if (reason === null) continue;
      faults.push({
        kind: 'dead-link',
        message: `${file}:${link.line} links to ${link.target}: ${reason}`,
        tickets: ticket ? [ticket] : [],
        file,
        line: link.line,
        target: link.target,
        reason,
      });
    }
  }
  return faults;
}

/**
 * Files under `dir` that differ from the commit or are not in it, ignored
 * files included, from the repository root. Null outside git.
 */
function uncommittedUnder(dir, base) {
  const status = git(dir, 'status', '--porcelain', '-z', '--untracked-files=all', '--ignored=matching', '--', '.');
  if (status === null) return null;
  const paths = [];
  const entries = status.split('\0').filter(Boolean);
  for (let i = 0; i < entries.length; i += 1) {
    const path = entries[i].slice(3);
    // git names an ignored folder once, not its files
    if (path.endsWith('/')) paths.push(...filesUnder(join(base, path)).map((file) => posix(relative(base, file))));
    else paths.push(path);
    if (/[RC]/.test(entries[i].slice(0, 2))) i += 1; // a rename is followed by the path it came from
  }
  const effort = `${posix(relative(base, dir))}/`;
  return paths.filter((path) => path.startsWith(effort)).filter((path) => !path.slice(effort.length).split('/').slice(0, -1).some(isSkippedFolder)).sort();
}

const isSkippedFolder = (name) => name === 'node_modules' || name.startsWith('.');

function filesUnder(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    // installed packages and hidden folders are not part of an effort's work
    if (entry.isDirectory() && isSkippedFolder(entry.name)) continue;
    if (entry.isDirectory()) found.push(...filesUnder(path));
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

const isMarkdown = (path) => path.toLowerCase().endsWith('.md');

/** What a file of the effort is. A spec is a file at the top of the effort named `spec.md` or `spec-<name>.md`. */
function kindOf(file, effortPath, isTicket) {
  if (isTicket) return 'ticket';
  const name = file.slice(effortPath.length + 1);
  if (name === 'map.md') return 'wayfinding-map';
  if (/^spec(-[^/]+)?\.md$/.test(name)) return 'spec';
  if (isMarkdown(file)) return 'markdown';
  const extension = extname(file).toLowerCase();
  if (extension === '.pdf') return 'pdf';
  return IMAGE_EXTENSIONS.includes(extension) ? 'image' : 'other';
}

function effortNames(tracker) {
  if (!existsSync(tracker)) return [];
  return readdirSync(tracker, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function readEffort(tracker, name) {
  const dir = join(tracker, name);
  if (!effortNames(tracker).includes(name)) {
    throw new RequestError(`no effort named "${name}"`, { efforts: effortNames(tracker) });
  }
  // Paths are given from the repository root, which is what a page cites.
  const base = git(dir, 'rev-parse', '--show-toplevel') ?? resolve(tracker, '..');
  const effortPath = posix(relative(base, dir));
  const issuesDir = join(dir, 'issues');
  const tickets = [];
  const headings = [];
  const files = [];
  const documents = new Map(); // markdown read so far, by path from the repository root

  // Only markdown is opened; every other file is listed and left alone.
  const document = (file) => {
    if (!documents.has(file)) {
      const lines = markdownLines(readFileSync(join(base, file), 'utf8'));
      documents.set(file, { lines, headings: headingsOf(lines, file) });
    }
    return documents.get(file);
  };

  const found = filesUnder(dir)
    .map((path) => ({ path, file: posix(relative(base, path)) }))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  for (const { path, file } of found) {
    const fileName = path.split(sep).at(-1);
    // A file in the issues folder is a ticket when its name starts with a ticket number.
    const isTicket =
      isMarkdown(path) && resolve(path, '..') === resolve(issuesDir) && new RegExp(`^${TICKET_NUMBER.source}-`).test(fileName);
    const kind = kindOf(file, effortPath, isTicket);
    if (!isMarkdown(path)) {
      files.push({ path: file, kind, lines: null });
      continue;
    }
    const { lines, headings: own } = document(file);
    files.push({ path: file, kind, lines: lines.length });
    headings.push(...own);
    if (isTicket) tickets.push(ticketOf(fileName, file, lines));
  }

  const ticketByFile = new Map(tickets.map((ticket) => [ticket.file, ticket.number]));
  const linksOf = (file) =>
    rawLinksOf(document(file).lines).map((raw) => {
      const link = resolveLink(raw, file);
      return { ...link, ticket: ticketByFile.get(link.path) ?? null };
    });
  const titleOf = (file) => document(file).headings.find((heading) => heading.level === 1)?.text ?? null;

  const stated = withStates(tickets.sort((a, b) => compareNumbers(a.number, b.number) || a.file.localeCompare(b.file))).map(
    (ticket) => ({ ...ticket, links: linksOf(ticket.file) }),
  );

  const mapFile = files.find((file) => file.kind === 'wayfinding-map')?.path;
  const map = mapFile ? mapOf(mapFile, document(mapFile), linksOf(mapFile), titleOf(mapFile)) : null;
  const specs = files
    .filter((file) => file.kind === 'spec')
    .map(({ path: file }) => ({
      file,
      title: titleOf(file),
      status: statusOf(field(headOf(document(file).lines), 'Status')),
      links: linksOf(file),
    }));

  /** Why a link leads nowhere, or null when it leads somewhere or is an outside address. */
  const deadLinkReason = (link) => {
    if (link.path === null) return null;
    const target = join(base, link.path);
    if (!existsSync(target)) return 'no such file';
    if (!link.fragment || !isMarkdown(link.path) || !statSync(target).isFile()) return null;
    if (/^L\d+(-L\d+)?$/.test(link.fragment)) return null; // a line range, not a heading
    return anchorsOf(document(link.path).headings).includes(link.fragment.toLowerCase()) ? null : 'no such heading';
  };
  const linked = [
    ...stated.map((ticket) => ({ file: ticket.file, ticket: ticket.number, links: ticket.links })),
    ...(map ? [{ file: map.file, ticket: null, links: map.links }] : []),
    ...specs.map((spec) => ({ file: spec.file, ticket: null, links: spec.links })),
  ].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  const uncommitted = uncommittedUnder(dir, base);
  return {
    effort: name,
    path: effortPath,
    commit: git(dir, 'rev-parse', 'HEAD'),
    dirty: uncommitted === null ? null : uncommitted.length > 0,
    uncommitted: uncommitted ?? [],
    tickets: stated,
    frontier: stated.filter((ticket) => ticket.state === 'open').map((ticket) => ticket.number),
    wayfinding_map: map,
    specs,
    files,
    headings,
    faults: faultsOf(stated, linked, deadLinkReason),
  };
}

/**
 * The wayfinding map: its sections, and each line under "Decisions so far"
 * with the ticket its first ticket link leads to.
 */
function mapOf(file, { lines, headings }, links, title) {
  const sections = headings
    .filter((heading) => heading.level === 2)
    .map(({ text, line, end_line }) => ({ text, line, end_line }));
  const settled = sections.find((section) => /^decisions so far$/i.test(section.text));
  const decisions = [];
  for (let line = settled ? settled.line + 1 : Infinity; settled && line <= settled.end_line; line += 1) {
    if (lines[line - 1].fenced || !/^[-*]\s+/.test(lines[line - 1].line)) continue;
    const onLine = links.filter((link) => link.line === line);
    decisions.push({
      line,
      title: onLine[0]?.text ?? null,
      ticket: onLine.find((link) => link.ticket !== null)?.ticket ?? null,
    });
  }
  return { file, title, sections, decisions, links };
}

function read(tracker, name) {
  if (name) return readEffort(tracker, name);
  return {
    efforts: effortNames(tracker).map((effort) => {
      const packet = readEffort(tracker, effort);
      return { name: effort, tickets: packet.tickets.length, frontier: packet.frontier };
    }),
  };
}

function main(argv) {
  const [command, name, ...rest] = argv;
  if (command === 'check') {
    const { output, exitCode } = check(argv.slice(1));
    process.exitCode = exitCode;
    return output;
  }
  if (command === 'ticket') {
    const { output, exitCode } = ticket(argv.slice(1));
    process.exitCode = exitCode;
    return output;
  }
  if (command === 'blast' || command === 'trace') {
    const { output, exitCode } = (command === 'blast' ? blast : trace)(argv.slice(1));
    process.exitCode = exitCode;
    return output;
  }
  if (command === 'drift') {
    const { output, exitCode } = drift(argv.slice(1), (effort) => readEffort(resolve('.scratch'), effort));
    process.exitCode = exitCode;
    return output;
  }
  if (command === 'read' && name === '--skills') {
    const { output, exitCode } = readSkills(rest);
    process.exitCode = exitCode;
    return output;
  }
  if (command !== 'read' || rest.length > 0) {
    throw new RequestError('usage: scope.mjs read [<effort>] | read --skills [<folder>] | check <candidate.json> <packet.json> [<graph.json>] [--page <page>] [--ticket <number>] [--concept <name>] | ticket <packet.json> <number> [<graph.json>] | drift <effort> <graph.json> [--glossary <path>] | blast <packet.json> <graph.json> <concept> | trace <packet.json> [<number>] [<graph.json>]');
  }
  return read(resolve('.scratch'), name);
}

try {
  process.stdout.write(`${JSON.stringify(main(process.argv.slice(2)), null, 2)}\n`);
} catch (error) {
  if (!(error instanceof RequestError)) throw error;
  process.stdout.write(`${JSON.stringify({ error: error.message, ...error.detail }, null, 2)}\n`);
  process.exitCode = 2;
}
