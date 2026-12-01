// The scope of one ticket, read off a scope packet and, when given, the
// effort's graph: its question, its blockers and where each was answered, the tickets that rest on it, the
// places the packet links it to and from, and the places only the graph relates
// it to. The ticket scope page is drawn from this, and `check` holds the page to it.
//
//   node scope.mjs ticket <packet.json> <number> [<graph.json>]
//
// Exit codes: 0 printed, 2 the request could not be answered, 3 several tickets
// share the number (they are listed). All but 0 print an `error`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Unanswerable, Undecided, readJson } from './common.mjs';
import { readGraph, relations, strongest } from './graph.mjs';

export { Unanswerable, Undecided, readJson };

const USAGE = 'usage: scope.mjs ticket <packet.json> <number> [<graph.json>]';

const isRange = (range) => Number.isInteger(range?.line) && Number.isInteger(range?.end_line);

/** A scope packet read from a file, refused when its tickets lack what every rule reads off them. */
export function packetAt(path) {
  const packet = readJson(path, 'scope packet');
  if (!Array.isArray(packet?.tickets)) throw new Unanswerable(`${path} is not a scope packet: it has no tickets`);
  const sound = packet.tickets.every(
    (ticket) =>
      typeof ticket?.number === 'string' &&
      typeof ticket.title === 'string' &&
      typeof ticket.file === 'string' &&
      Array.isArray(ticket.blockers) &&
      isRange(ticket.header),
  );
  if (!sound) throw new Unanswerable(`${path} is not a scope packet: a ticket lacks its number, title, file, blockers or header`);
  const lists = ['headings', 'files', 'specs', 'faults', 'uncommitted'].every((key) => packet[key] === undefined || Array.isArray(packet[key]));
  if (!lists) throw new Unanswerable(`${path} is not a scope packet: its headings, files, specs, faults and uncommitted files are lists`);
  const isObject = (value) => typeof value === 'object' && value !== null;
  const specs = (packet.specs ?? []).every((spec) => isObject(spec) && typeof spec.file === 'string');
  const map = packet.wayfinding_map ?? null;
  const mapSound = map === null || (isObject(map) && typeof map.file === 'string' && Array.isArray(map.decisions) && map.decisions.every(isObject));
  if (!specs || !mapSound) throw new Unanswerable(`${path} is not a scope packet: a spec lacks its file, or the wayfinding map lacks its file or its list of decisions`);
  return packet;
}

/**
 * The ticket a number names, with or without its leading zeros, or null. In a
 * faulty effort two tickets can share a number: the number alone then settles
 * on neither, and one is named by its file or by `<number>-<slug>`.
 */
export function ticketNumbered(packet, given) {
  const bare = (number) => String(number).replace(/^0+(?=.)/, '').toLowerCase();
  const named = packet.tickets.find((ticket) => ticket.file === given || `${ticket.number}-${ticket.slug}` === given);
  if (named) return named;
  const exact = packet.tickets.filter((ticket) => ticket.number === given);
  const matches = exact.length > 0 ? exact : packet.tickets.filter((ticket) => bare(ticket.number) === bare(given));
  if (matches.length > 1) {
    const candidates = matches.map((ticket) => ({ number: ticket.number, title: ticket.title, file: ticket.file }));
    throw new Undecided(`${matches.length} tickets share the number ${matches[0].number}: name one by its file`, 3, { candidates });
  }
  return matches[0] ?? null;
}

export function graphAt(path) {
  const graph = readGraph(readJson(path, 'graph'));
  if (graph === null) throw new Unanswerable(`${path} is not a Graphify graph: it has no nodes and links`);
  return graph;
}

/** One key for a place, so the same lines of the same file are listed once. */
export const placeKey = ({ file, line, end_line }) => `${file}:${line}-${end_line}`;

/** Whether one place takes in another: the same lines of a file, or more of it. */
export const holds = (outer, inner) => outer.file === inner.file && outer.line <= inner.line && inner.end_line <= outer.end_line;

export const byPlace = (a, b) => a.place.file.localeCompare(b.place.file) || a.place.line - b.place.line;

/** The deepest section of a file of the packet that holds a line, or the line alone above the first heading. */
export function sectionAt(packet, file, line) {
  const holding = (packet.headings ?? []).filter((heading) => heading.file === file && heading.line <= line && line <= heading.end_line);
  const deepest = holding.sort((a, b) => b.line - a.line)[0];
  return deepest
    ? { file, heading: deepest.text, line: deepest.line, end_line: deepest.end_line }
    : { file, heading: null, line, end_line: line };
}

/**
 * The passage a line stands in: its deepest section, cut short at the first
 * heading below when the line is above it. A line under a file's title and
 * above its first section is thus in the file's opening, not the whole file.
 */
export function passageAt(packet, file, line) {
  const section = sectionAt(packet, file, line);
  const firstBelow = (packet.headings ?? [])
    .filter((heading) => heading.file === file && heading.line > section.line && heading.line <= section.end_line)
    .sort((a, b) => a.line - b.line)[0];
  return firstBelow && line < firstBelow.line ? { ...section, end_line: firstBelow.line - 1 } : section;
}

/**
 * A whole file as one place. A file whose lines the packet does not hold (one
 * outside the effort, a PDF, an image) is a place with no lines: it can be
 * named, not cited by line.
 */
function wholeFile(packet, file) {
  const lines = (packet.files ?? []).find((entry) => entry.path === file)?.lines;
  if (!Number.isInteger(lines)) return { file, heading: null, line: null, end_line: null };
  const first = (packet.headings ?? []).find((heading) => heading.file === file && heading.line === 1);
  return { file, heading: first?.text ?? null, line: 1, end_line: lines };
}

const headingNamed = (packet, file, name) =>
  (packet.headings ?? []).find((heading) => heading.file === file && heading.level === 2 && heading.text.toLowerCase() === name);

export function sectionNamed(packet, ticket, name) {
  const heading = headingNamed(packet, ticket.file, name);
  return heading ? { file: ticket.file, heading: heading.text, line: heading.line, end_line: heading.end_line } : null;
}

export const headerPlace = (ticket) => ({ file: ticket.file, heading: null, line: ticket.header.line, end_line: ticket.header.end_line });

function blockersOf(packet, ticket) {
  return ticket.blockers.flatMap((number) => {
    const blocker = packet.tickets.find((other) => other.number === number);
    if (!blocker) return []; // a blocker that names no ticket is one of the packet's faults
    const answer = sectionNamed(packet, blocker, 'answer');
    return [
      {
        number,
        title: blocker.title,
        status: blocker.status,
        state: blocker.state,
        answered: answer !== null,
        cite: answer ?? headerPlace(blocker),
      },
    ];
  });
}

/** The tickets the packet says wait on this one, each by its header. */
function dependentsOf(packet, ticket) {
  return packet.tickets
    .filter((other) => other !== ticket && other.blockers.includes(ticket.number))
    .map((other) => ({ number: other.number, title: other.title, status: other.status, state: other.state, cite: headerPlace(other) }));
}

/** Every link of the packet with the file it is written in. */
export function linksOf(packet) {
  const from = (file, links) => (links ?? []).map((link) => ({ ...link, file }));
  return [
    ...packet.tickets.flatMap((ticket) => from(ticket.file, ticket.links)),
    ...(packet.wayfinding_map ? from(packet.wayfinding_map.file, packet.wayfinding_map.links) : []),
    ...(packet.specs ?? []).flatMap((spec) => from(spec.file, spec.links)),
  ];
}

/** The fragment of a link as the section it names, when the packet has a heading that slugs to it. */
function fragmentPlace(packet, link) {
  const slug = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/g, '-');
  const heading = (packet.headings ?? []).find((entry) => entry.file === link.path && slug(entry.text) === link.fragment.toLowerCase());
  return heading ? { file: link.path, heading: heading.text, line: heading.line, end_line: heading.end_line } : null;
}

/** The places the packet links the ticket to (`out`) and the places that link to it (`in`). */
export function linkedOf(packet, ticket, blockers) {
  const blockerFiles = new Set(blockers.map((blocker) => blocker.cite.file));
  const decisionLines = new Set((packet.wayfinding_map?.decisions ?? []).map((decision) => decision.line));
  // a link that leads nowhere is one of the packet's faults, not a place
  const dead = new Set((packet.faults ?? []).filter((fault) => fault.kind === 'dead-link').map((fault) => `${fault.file}:${fault.line} ${fault.target}`));
  const items = new Map();
  const add = (direction, place, link) => {
    if (dead.has(`${link.file}:${link.line} ${link.target}`)) return;
    const key = `${direction} ${placeKey(place)}`;
    if (!items.has(key)) items.set(key, { direction, place, links: [] });
    items.get(key).links.push({ file: link.file, line: link.line, text: link.text });
  };
  for (const link of linksOf(packet)) {
    if (!link.path) continue;
    if (link.file === ticket.file && link.path !== ticket.file) {
      // a blocker is on the page already, with its answer
      if (blockerFiles.has(link.path) && !link.fragment) continue;
      add('out', (link.fragment && fragmentPlace(packet, link)) || wholeFile(packet, link.path), link);
    } else if (link.file !== ticket.file && link.path === ticket.file) {
      const onMap = link.file === packet.wayfinding_map?.file && decisionLines.has(link.line);
      const section = sectionAt(packet, link.file, link.line);
      add('in', onMap ? { ...section, line: link.line, end_line: link.line } : section, link);
    }
  }
  const order = { out: 0, in: 1 };
  return [...items.values()].sort((a, b) => order[a.direction] - order[b.direction] || byPlace(a, b));
}

/** The lines of a file read from where the helper runs, or null when it is not there. */
export function linesOfFile(file, cwd = process.cwd()) {
  try {
    const lines = readFileSync(resolve(cwd, file), 'utf8').split(/\r?\n/);
    if (lines.at(-1) === '') lines.pop(); // the newline that ends the file starts no line
    return lines;
  } catch {
    return null;
  }
}

/**
 * A line of a file outside the effort as a place: the paragraph it is in (a
 * glossary term with its definition, a sentence of an ADR), under the nearest
 * heading the graph has above it. The line alone when the file cannot be read.
 */
export function paragraphAt(graph, file, line) {
  const above = graph.nodes.filter((other) => other.heading && other.file === file && other.line <= line);
  const nearest = above.sort((a, b) => b.line - a.line)[0];
  const lines = linesOfFile(file);
  const filled = (number) => lines !== null && number >= 1 && number <= lines.length && lines[number - 1].trim() !== '';
  let [first, last] = [line, line];
  if (filled(line)) {
    while (filled(first - 1)) first -= 1;
    while (filled(last + 1)) last += 1;
  }
  return { file, heading: nearest?.label ?? null, line: first, end_line: last };
}

/** The place a node of the graph stands in: its section in the packet, or its paragraph in a file outside the effort. */
export function placeOfNode(packet, graph, node) {
  if ((packet.files ?? []).some((file) => file.path === node.file)) return sectionAt(packet, node.file, node.line);
  return paragraphAt(graph, node.file, node.line);
}

/**
 * What only the graph relates the ticket to, by the tag of the most trusted
 * relation to each place. `covered(place)` is true for a place the packet
 * already gives; `only(file)` narrows the files looked at.
 */
export function graphOf(packet, graph, ticket, covered, only = () => true) {
  const places = new Map();
  for (const link of relations(graph)) {
    const [here, there] = link.from.file === ticket.file ? [link.from, link.to] : [link.to, link.from];
    if (here.file !== ticket.file || !only(there.file)) continue;
    const place = placeOfNode(packet, graph, there);
    const key = placeKey(place);
    if (!places.has(key)) places.set(key, { place, links: [], via: [] });
    places.get(key).links.push(link);
    places.get(key).via.push({ here: here.label, there: there.label, relation: link.relation, tag: link.tag, score: link.score });
  }
  const tagged = (tag) => [...places.values()].filter((entry) => strongest(entry.links) === tag && !covered(entry.place));
  const listed = (tag) =>
    tagged(tag)
      .map(({ place, via }) => ({ place, via: via.filter((step) => step.tag === tag) }))
      .sort(byPlace);
  // left off the page: the relations to a place nothing stronger puts on it
  const ambiguous = tagged('AMBIGUOUS').reduce((count, entry) => count + entry.links.length, 0);
  return { related: listed('EXTRACTED'), inferred: listed('INFERRED'), ambiguous };
}

/** The ticket a request names, or the refusal that says which tickets there are. */
export function ticketOf(packet, number) {
  const ticket = ticketNumbered(packet, number);
  if (!ticket) throw new Unanswerable(`the packet holds no ticket ${number}; it has ${[...new Set(packet.tickets.map((entry) => entry.number))].join(', ')}`);
  return ticket;
}

/** The scope of one ticket. `graph` is what `readGraph` returns, or null. */
export function ticketScope(packet, number, graph = null) {
  const ticket = ticketOf(packet, number);
  const blockers = blockersOf(packet, ticket);
  const linked = linkedOf(packet, ticket, blockers);
  const dependents = dependentsOf(packet, ticket);
  const known = [...blockers, ...dependents].map((entry) => entry.cite).concat(linked.map((item) => item.place).filter((place) => place.line !== null));
  return {
    effort: packet.effort,
    commit: packet.commit,
    dirty: packet.dirty,
    ticket: {
      number: ticket.number,
      title: ticket.title,
      type: ticket.type,
      status: ticket.status,
      state: ticket.state,
      file: ticket.file,
      header: ticket.header,
      question: sectionNamed(packet, ticket, 'question') ?? headerPlace(ticket),
    },
    blockers,
    dependents,
    linked,
    // what the packet already gives, or gives more exactly, is the packet's to state
    graph: graph ? graphOf(packet, graph, ticket, (place) => known.some((given) => holds(place, given))) : null,
    faults: (packet.faults ?? []).filter((fault) => (fault.tickets ?? []).includes(ticket.number)),
  };
}

/** Runs `ticket` on its arguments and returns what to print and the exit code. */
export function ticket(args) {
  try {
    if (args.length < 2 || args.length > 3 || args.some((arg) => arg.startsWith('--'))) throw new Unanswerable(USAGE);
    const [packetPath, number, graphPath] = args;
    const packet = packetAt(packetPath);
    return { output: ticketScope(packet, number, graphPath ? graphAt(graphPath) : null), exitCode: 0 };
  } catch (error) {
    if (error instanceof Undecided) return { output: { error: error.message, ...error.detail }, exitCode: error.exitCode };
    if (!(error instanceof Unanswerable)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}
