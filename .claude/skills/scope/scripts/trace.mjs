// The trace of one decision, read off a scope packet and, when given, the
// effort's graph: the answer of the ticket that settled it, its line on the
// wayfinding map, each spec section that links to the ticket, the specs and
// ADRs the ticket itself links to, and the spec sections and ADR paragraphs
// only the graph relates to it. Each step stands at the time its lines were
// last changed, which git is asked for. The decision trace page is drawn from
// this, and `check` holds the page to it.
//
//   node scope.mjs trace <packet.json> [<number>] [<graph.json>]    (run from the repository root)
//
// Without a number it lists the decisions there are to trace.
// Exit codes: 0 printed, 2 the request could not be answered, 3 several tickets
// share the number (they are listed). All but 0 print an `error`.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { Unanswerable, Undecided, byPlace, graphAt, graphOf, holds, linesOfFile, linkedOf, packetAt, passageAt, placeKey, sectionAt, sectionNamed, ticketOf } from './ticket.mjs';

const USAGE = 'usage: scope.mjs trace <packet.json> [<number>] [<graph.json>]';

const seconds = (epoch) => new Date(epoch * 1000).toISOString().replace('.000Z', 'Z');

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

/**
 * Whether a file differs from the packet's commit, or is not in it at all. The
 * packet lists the effort's own such files; a file outside the effort (an ADR)
 * is asked of git, and outside git nothing is committed.
 */
export function isUncommittedFile(packet, file, cwd) {
  if (packet.commit === null || (packet.uncommitted ?? []).includes(file)) return true;
  if ((packet.files ?? []).some((entry) => entry.path === file)) return false;
  try {
    return git(cwd, 'status', '--porcelain', '--', file).trim() !== '';
  } catch {
    return true;
  }
}

/** When a place's lines were last changed: by the commits that wrote them, or by the file's own time when it is uncommitted. */
function lastChanged(packet, place, uncommitted, cwd) {
  try {
    if (uncommitted) return seconds(Math.floor(statSync(resolve(cwd, place.file)).mtimeMs / 1000));
    const blame = git(cwd, 'blame', '--porcelain', '-L', `${place.line},${place.end_line}`, packet.commit, '--', place.file);
    const times = [...blame.matchAll(/^author-time (\d+)$/gm)].map((match) => Number(match[1]));
    return times.length > 0 ? seconds(Math.max(...times)) : null;
  } catch {
    return null; // not in the repository the packet was read from
  }
}

/** Each place of a spec that links to the ticket, with the links. */
function specSteps(packet, ticket) {
  const places = new Map();
  for (const spec of packet.specs ?? []) {
    for (const link of spec.links ?? []) {
      if (link.path !== ticket.file) continue;
      const place = passageAt(packet, spec.file, link.line);
      const key = placeKey(place);
      if (!places.has(key)) places.set(key, { place, links: [] });
      places.get(key).links.push({ line: link.line, text: link.text });
    }
  }
  return [...places.values()].sort(byPlace);
}

/**
 * The specs and ADRs the ticket itself links to. A file the packet holds no
 * lines of (an ADR) is the whole file, by the lines it has where the helper runs.
 */
function linkedSteps(packet, ticket, carries) {
  return linkedOf(packet, ticket, [])
    .filter((item) => item.direction === 'out' && carries(item.place.file))
    .map(({ place, links }) => {
      const count = place.line === null ? linesOfFile(place.file)?.length ?? null : null;
      const whole = count === null ? place : { ...place, line: 1, end_line: count };
      return { place: whole, links: links.map(({ line, text }) => ({ line, text })) };
    });
}

/** The tickets a section's own links name: none means no ticket is linked from it. */
function ticketsLinkedFrom(packet, place) {
  const spec = (packet.specs ?? []).find((entry) => entry.file === place.file);
  if (!spec) return null;
  const numbers = (spec.links ?? [])
    .filter((link) => place.line <= link.line && link.line <= place.end_line)
    .flatMap((link) => packet.tickets.filter((entry) => entry.file === link.path).map((entry) => entry.number));
  return [...new Set(numbers)].sort();
}

/** The trace of the decision one ticket settled. `graph` is what `readGraph` returns, or null. */
export function decisionTrace(packet, number, graph = null, cwd = process.cwd()) {
  const ticket = ticketOf(packet, number);
  const answer = sectionNamed(packet, ticket, 'answer');
  if (!answer) throw new Unanswerable(`ticket ${ticket.number} has no answer yet: there is no decision to trace`);

  const map = packet.wayfinding_map;
  const decision = (map?.decisions ?? []).find((entry) => entry.ticket === ticket.number);
  const absent = [];
  if (!map) absent.push('the effort has no wayfinding map');
  else if (!decision) absent.push(`the wayfinding map has no "decisions so far" line for ticket ${ticket.number}`);

  const specs = new Set((packet.specs ?? []).map((spec) => spec.file));
  const carries = (file) => specs.has(file) || file.startsWith('docs/adr/');
  const linking = specSteps(packet, ticket);
  const linked = linkedSteps(packet, ticket, carries);
  // what the packet relates to the ticket, either way round, is the packet's to state
  const stated = [...linking, ...linked].map((step) => step.place);
  const covered = (place) => stated.some((given) => given.file === place.file && (given.line === null || holds(given, place) || holds(place, given)));
  const further = graph ? graphOf(packet, graph, ticket, covered, carries) : { related: [], inferred: [], ambiguous: 0 };
  const numbered = (kind, entries) => entries.map((entry, index) => ({ id: `${kind}-${index + 1}`, kind, ...entry }));
  const steps = [
    { id: 'answer', kind: 'answer', place: answer },
    ...(decision
      ? [{ id: 'map', kind: 'map', place: { ...sectionAt(packet, map.file, decision.line), line: decision.line, end_line: decision.line }, title: decision.title }]
      : []),
    ...numbered('spec', linking),
    ...numbered('linked', linked),
    ...numbered('related', further.related),
    ...numbered('inferred', further.inferred),
  ].map(({ id, kind, place, ...rest }) => {
    const uncommitted = isUncommittedFile(packet, place.file, cwd);
    const tickets = kind === 'related' || kind === 'inferred' ? ticketsLinkedFrom(packet, place) : null;
    return {
      id,
      kind,
      place,
      at: place.line === null ? null : lastChanged(packet, place, uncommitted, cwd),
      uncommitted,
      ...rest,
      // a spec section the graph relates to the decision, from which no ticket at all is linked
      ...(tickets === null ? {} : { no_ticket_linked: tickets.length === 0 }),
    };
  });

  return {
    effort: packet.effort,
    commit: packet.commit,
    dirty: packet.dirty,
    ticket: { number: ticket.number, title: ticket.title, type: ticket.type, status: ticket.status, state: ticket.state, file: ticket.file, header: ticket.header },
    steps,
    absent,
    graph: graph ? { ambiguous: further.ambiguous } : null,
    faults: (packet.faults ?? []).filter((fault) => (fault.tickets ?? []).includes(ticket.number)),
  };
}

/** The decisions there are to trace: the map's lines, and every ticket that has an answer. */
function decisionsOf(packet) {
  const answered = packet.tickets.filter((ticket) => sectionNamed(packet, ticket, 'answer')).map((ticket) => ticket.number);
  return {
    effort: packet.effort,
    decisions: (packet.wayfinding_map?.decisions ?? []).map(({ ticket, title, line }) => ({ ticket, title, line })),
    answered: [...new Set(answered)],
  };
}

/** Runs `trace` on its arguments and returns what to print and the exit code. */
export function trace(args, cwd = process.cwd()) {
  try {
    if (args.length < 1 || args.length > 3 || args.some((arg) => arg.startsWith('--'))) throw new Unanswerable(USAGE);
    const [packetPath, number, graphPath] = args;
    const packet = packetAt(packetPath);
    if (number === undefined) return { output: decisionsOf(packet), exitCode: 0 };
    return { output: decisionTrace(packet, number, graphPath ? graphAt(graphPath) : null, cwd), exitCode: 0 };
  } catch (error) {
    if (error instanceof Undecided) return { output: { error: error.message, ...error.detail }, exitCode: error.exitCode };
    if (!(error instanceof Unanswerable)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}
