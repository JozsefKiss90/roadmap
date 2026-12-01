#!/usr/bin/env node
// The scope helper: reads one effort of the local markdown issue tracker and
// prints its scope packet as JSON. It reads files and asks git two questions;
// it writes nothing and needs nothing beyond Node.
//
//   node scope.mjs read [<effort>]    (run from the repository root)
//
// Exit codes: 0 a packet (or the list of efforts) was printed, 2 the request
// could not be answered (the JSON printed has an `error`).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

// Statuses that close a ticket whatever its boxes say. `done` and `wontfix`
// are how implementation tickets in this tracker are closed by hand.
const CLOSING_STATUSES = ['resolved', 'done', 'wontfix'];
const IMPLEMENTATION = 'implementation';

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
    if (mark) {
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
  const found = value.replace(/\([^)]*\)/g, '').match(new RegExp(`\\b${TICKET_NUMBER.source}\\b`, 'g')) ?? [];
  return [...new Set(found.map(ticketNumber))];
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
    status: word(field(head, 'Status'))?.toLowerCase() ?? null,
    blockers: blockersOf(field(head, 'Blocked by')),
    checklist: checklistOf(lines),
  };
}

/**
 * Where a ticket stands. An implementation ticket in this tracker keeps its
 * triage status when the work is done, so ticked acceptance boxes close it too.
 */
function isResolved(ticket) {
  if (CLOSING_STATUSES.includes(ticket.status)) return true;
  const { ticked, total } = ticket.checklist;
  return ticket.type === IMPLEMENTATION && total > 0 && ticked === total;
}

function withStates(tickets) {
  const resolved = new Set(tickets.filter(isResolved).map((ticket) => ticket.number));
  return tickets.map((ticket) => {
    let state = 'open';
    if (resolved.has(ticket.number)) state = 'resolved';
    else if (ticket.status === 'claimed') state = 'claimed';
    else if (ticket.blockers.some((blocker) => !resolved.has(blocker))) state = 'blocked';
    return { ...ticket, state };
  });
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
  return paths.sort();
}

function filesUnder(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...filesUnder(path));
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

const markdownFilesUnder = (dir) => filesUnder(dir).filter((path) => path.toLowerCase().endsWith('.md'));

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
  const issuesDir = join(dir, 'issues');
  const tickets = [];
  const headings = [];
  const files = markdownFilesUnder(dir)
    .map((path) => ({ path, file: posix(relative(base, path)) }))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  for (const { path, file } of files) {
    const lines = markdownLines(readFileSync(path, 'utf8'));
    headings.push(...headingsOf(lines, file));
    const fileName = path.split(sep).at(-1);
    // A file in the issues folder is a ticket when its name starts with a ticket number.
    if (resolve(path, '..') === resolve(issuesDir) && new RegExp(`^${TICKET_NUMBER.source}-`).test(fileName)) {
      tickets.push(ticketOf(fileName, file, lines));
    }
  }
  const stated = withStates(tickets.sort((a, b) => compareNumbers(a.number, b.number)));
  const uncommitted = uncommittedUnder(dir, base);
  return {
    effort: name,
    path: posix(relative(base, dir)),
    commit: git(dir, 'rev-parse', 'HEAD'),
    dirty: uncommitted === null ? null : uncommitted.length > 0,
    uncommitted: uncommitted ?? [],
    tickets: stated,
    frontier: stated.filter((ticket) => ticket.state === 'open').map((ticket) => ticket.number),
    headings,
  };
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
  if (command !== 'read' || rest.length > 0) throw new RequestError('usage: scope.mjs read [<effort>]');
  return read(resolve('.scratch'), name);
}

try {
  process.stdout.write(`${JSON.stringify(main(process.argv.slice(2)), null, 2)}\n`);
} catch (error) {
  if (!(error instanceof RequestError)) throw error;
  process.stdout.write(`${JSON.stringify({ error: error.message, ...error.detail }, null, 2)}\n`);
  process.exitCode = 2;
}
