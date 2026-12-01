// The grounding check of the scope helper: compares an Archify candidate with
// the scope packet it was drawn from and lists what on the candidate the packet
// does not bear out. It reads the two files and asks git one question.
//
//   node scope.mjs check <candidate.json> <packet.json> [--page frontier-map]
//
// Exit codes: 0 no fault (warnings may be printed), 1 at least one fault,
// 2 the request could not be answered (the JSON printed has an `error`).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const USAGE = 'usage: scope.mjs check <candidate.json> <packet.json> [--page frontier-map]';

/** The fixed text a node's explanation ends with when its file cannot be cited through Archify. */
const TEXT_SOURCE = /Source: (\S.*?):(\d+)-(\d+) \(uncommitted\)\s*$/;
// tickets sharing a number are drawn as `t<number>-1`, `t<number>-2`
const TICKET_NODE = /^t(\d+[a-z]?)(?:-\d+)?$/;
const UNCOMMITTED_MARK = 'uncommitted · ';
const FAULT_MARK = 'fault · ';
const FRONTIER_MARK = ' · frontier';
/** The word a sublabel uses for each type that is not drawn under its own name. */
const TYPE_WORDS = { implementation: 'ticket' };
const NO_STATUS = 'no status';

class Unanswerable extends Error {}

function readJson(path, what) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    throw new Unanswerable(`cannot read the ${what} at ${path}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Unanswerable(`the ${what} at ${path} is not JSON`);
  }
}

/** The line ranges of each path that a source may fall inside. */
function citableRanges(packet) {
  const ranges = new Map();
  const add = (path, line, end_line) => ranges.set(path, [...(ranges.get(path) ?? []), { line, end_line }]);
  if (Array.isArray(packet.files)) {
    for (const file of packet.files) if (Number.isInteger(file.lines)) add(file.path, 1, file.lines);
    return ranges;
  }
  // a packet from before `files`: only what its tickets and headings span is known
  for (const ticket of packet.tickets) add(ticket.file, ticket.header.line, ticket.header.end_line);
  for (const heading of packet.headings ?? []) add(heading.file, heading.line, heading.end_line);
  return ranges;
}

/** A node's sources, whichever of the two forms each is written in. */
function sourcesOf(node) {
  const sources = (node.sources ?? []).map((source) => ({
    form: 'verified',
    path: source.path,
    line: source.line,
    end_line: source.end_line ?? source.line,
  }));
  const text = typeof node.explanation === 'string' && node.explanation.match(TEXT_SOURCE);
  if (text) sources.push({ form: 'text', path: text[1], line: Number(text[2]), end_line: Number(text[3]) });
  return sources;
}

const where = ({ path, line, end_line }) => `${path}:${line}-${end_line}`;

/** Outside git nothing is committed, so every file counts as uncommitted. */
const isUncommitted = (packet, path) => packet.commit === null || (packet.uncommitted ?? []).includes(path);

function sourceFindings(node, packet, ranges) {
  const sources = sourcesOf(node);
  if (sources.length === 0) {
    return [{ rule: 'source/missing', message: `"${node.id}" cites no source` }];
  }
  const findings = [];
  for (const source of sources) {
    const known = ranges.get(source.path);
    const inRange =
      known &&
      Number.isInteger(source.line) &&
      Number.isInteger(source.end_line) &&
      source.line <= source.end_line &&
      known.some((range) => range.line <= source.line && source.end_line <= range.end_line);
    if (!inRange) {
      const reason = known ? 'those lines are not in the packet' : 'the packet has no such markdown file';
      findings.push({ rule: 'source/not-in-packet', message: `"${node.id}" cites ${where(source)}: ${reason}` });
    } else if (source.form === 'text' && !isUncommitted(packet, source.path)) {
      findings.push({
        rule: 'source/wrong-form',
        message: `"${node.id}" names ${source.path} as uncommitted, but the packet has it committed: cite it in \`sources\` so Archify verifies it`,
      });
    } else if (source.form === 'verified' && isUncommitted(packet, source.path)) {
      findings.push({
        rule: 'source/wrong-form',
        message: `"${node.id}" cites ${source.path} in \`sources\`, but the packet has it uncommitted: name it at the end of the explanation instead`,
      });
    }
  }
  return findings;
}

/** What a ticket node's sublabel states: `[uncommitted · ][fault · ]<type> · <status>[ · frontier]`. */
function statedOn(node) {
  let text = typeof node.sublabel === 'string' ? node.sublabel : '';
  const uncommitted = text.startsWith(UNCOMMITTED_MARK);
  if (uncommitted) text = text.slice(UNCOMMITTED_MARK.length);
  const fault = text.startsWith(FAULT_MARK);
  if (fault) text = text.slice(FAULT_MARK.length);
  const frontier = text.endsWith(FRONTIER_MARK);
  if (frontier) text = text.slice(0, -FRONTIER_MARK.length);
  const cut = text.indexOf(' · ');
  const [type, status] = cut === -1 ? [text || null, null] : [text.slice(0, cut), text.slice(cut + 3)];
  return { uncommitted, fault, type, status, frontier };
}

const ticketOfNode = (id) => (typeof id === 'string' ? id.match(TICKET_NODE)?.[1] ?? null : null);

/**
 * The ticket a node stands for, or null. Two tickets can share a number in a
 * faulty effort: the node is then the one whose file it cites.
 */
function ticketFor(node, tickets) {
  const sameNumber = tickets.filter((ticket) => ticket.number === ticketOfNode(node.id));
  const cited = sourcesOf(node).map((source) => source.path);
  return sameNumber.find((ticket) => cited.includes(ticket.file)) ?? sameNumber[0] ?? null;
}

function ticketFindings(node, packet) {
  const ticket = ticketFor(node, packet.tickets);
  if (ticket === null) {
    return [{ rule: 'ticket/unknown', message: `"${node.id}" stands for ticket ${ticketOfNode(node.id)}, which the packet does not hold` }];
  }
  const findings = [];
  const sources = sourcesOf(node);
  const { line, end_line } = ticket.header;
  if (sources.length > 0 && !sources.some((source) => source.path === ticket.file && source.line === line && source.end_line === end_line)) {
    findings.push({ rule: 'ticket/source', message: `"${node.id}" does not cite its ticket's header, ${ticket.file}:${line}-${end_line}` });
  }
  const stated = statedOn(node);
  const type = TYPE_WORDS[ticket.type] ?? ticket.type;
  const status = ticket.status ?? NO_STATUS;
  if (stated.type !== null && stated.type !== type) {
    findings.push({ rule: 'ticket/type', message: `"${node.id}" states the type "${stated.type}"; the packet has "${type}"` });
  }
  if (stated.status !== null && stated.status !== status) {
    findings.push({ rule: 'ticket/status', message: `"${node.id}" states the status "${stated.status}"; the packet has "${status}"` });
  }
  const label = typeof node.label === 'string' ? node.label : '';
  const explanation = typeof node.explanation === 'string' ? node.explanation : '';
  if (!label.startsWith(`${ticket.number} `) || !explanation.startsWith(ticket.title)) {
    findings.push({
      rule: 'ticket/title',
      message: `"${node.id}" must be labelled "${ticket.number} <title>" and explained by the title the packet has, "${ticket.title}"`,
    });
  }
  if (stated.uncommitted !== isUncommitted(packet, ticket.file)) {
    findings.push({
      rule: 'ticket/uncommitted-mark',
      message: `"${node.id}" ${stated.uncommitted ? 'is marked uncommitted, but the packet has its file committed' : `must begin its sublabel with "${UNCOMMITTED_MARK}": the packet has its file uncommitted`}`,
    });
  }
  return findings;
}

/** The blocker pairs the packet holds between tickets that exist, as `<blocker>-<ticket>`. */
function blockerPairs(packet) {
  const numbers = new Set(packet.tickets.map((ticket) => ticket.number));
  const pairs = new Set();
  for (const ticket of packet.tickets) {
    for (const blocker of ticket.blockers) if (numbers.has(blocker)) pairs.add(`${blocker}-${ticket.number}`);
  }
  return pairs;
}

/** The blocker pair an edge states, when both its ends are ticket nodes on the page. */
function pairOf(edge, nodeIds) {
  const [from, to] = [ticketOfNode(edge.from), ticketOfNode(edge.to)];
  return from !== null && to !== null && nodeIds.has(edge.from) && nodeIds.has(edge.to) ? `${from}-${to}` : null;
}

/** An edge between two ticket nodes states that the first blocks the second. */
function blockerFindings(candidate, packet) {
  const pairs = blockerPairs(packet);
  const nodeIds = new Set(candidate.nodes.map((node) => node.id));
  const findings = [];
  for (const edge of candidate.edges ?? []) {
    const pair = pairOf(edge, nodeIds);
    if (pair !== null && !pairs.has(pair)) {
      findings.push({
        rule: 'ticket/blockers',
        element: edge.id,
        message: `the edge from ${edge.from} to ${edge.to} states a blocker the packet does not have`,
      });
    }
  }
  return findings;
}

/** The Archify node type each ticket state is drawn as. */
const NODE_TYPE_OF_STATE = { resolved: 'backend', claimed: 'messagebus', blocked: 'security', open: 'frontend' };
const FAULTS_CARD = /^Faults \(/;

/**
 * The rules of the frontier map: every ticket once and nothing else, in its
 * state's colour, exactly the packet's blocker pairs, and the packet's faults.
 */
function frontierMapFindings(candidate, packet) {
  const findings = [];
  const frontier = new Set(packet.frontier ?? []);
  const faults = packet.faults ?? [];
  const faulted = new Set(faults.flatMap((fault) => fault.tickets ?? []));
  const placed = new Set();
  for (const ticket of packet.tickets) {
    const node = candidate.nodes.find((drawn) => !placed.has(drawn) && TICKET_NODE.test(drawn.id) && ticketFor(drawn, packet.tickets) === ticket);
    const id = node?.id ?? `t${ticket.number}`;
    if (!node) {
      findings.push({ rule: 'frontier-map/ticket-dropped', element: id, message: `ticket ${ticket.number} is in the packet and not on the page` });
      continue;
    }
    placed.add(node);
    if (node.type !== NODE_TYPE_OF_STATE[ticket.state]) {
      findings.push({
        rule: 'frontier-map/state',
        element: id,
        message: `ticket ${ticket.number} is ${ticket.state} in the packet, which is drawn as "${NODE_TYPE_OF_STATE[ticket.state]}", not "${node.type}"`,
      });
    }
    const stated = statedOn(node);
    const onFrontier = frontier.has(ticket.number) && ticket.state === 'open';
    if (stated.frontier !== onFrontier || (node.emphasis === true) !== onFrontier) {
      findings.push({
        rule: 'frontier-map/frontier',
        element: id,
        message: onFrontier
          ? `ticket ${ticket.number} is on the packet's frontier: its sublabel must end with "${FRONTIER_MARK.trim()}" and it must carry \`emphasis\``
          : `ticket ${ticket.number} is not on the packet's frontier and is marked as if it were`,
      });
    }
    if (packet.faults && stated.fault !== faulted.has(ticket.number)) {
      findings.push({
        rule: 'frontier-map/faults',
        element: id,
        message: faulted.has(ticket.number)
          ? `a fault of the packet names ticket ${ticket.number}: its sublabel must carry "${FAULT_MARK}"`
          : `no fault of the packet names ticket ${ticket.number}, and its sublabel is marked "${FAULT_MARK.trim()}"`,
      });
    }
  }
  for (const node of candidate.nodes) {
    if (!placed.has(node)) {
      findings.push({ rule: 'frontier-map/node-added', element: node.id, message: `"${node.id}" is not a ticket of the packet, or is a second node for one` });
    }
  }
  if (packet.faults) {
    const cards = (candidate.cards ?? []).filter((card) => FAULTS_CARD.test(card.title ?? ''));
    const wanted = faults.length > 0 ? [`Faults (${faults.length})`] : [];
    if (cards.map((card) => card.title).join('|') !== wanted.join('|')) {
      findings.push({
        rule: 'frontier-map/faults',
        message: faults.length > 0 ? `the packet has ${faults.length} faults: the page needs one card titled "${wanted[0]}"` : 'the packet has no faults and the page has a faults card',
      });
    }
  }
  const pairs = blockerPairs(packet);
  const nodeIds = new Set(candidate.nodes.map((node) => node.id));
  const drawn = new Set();
  for (const edge of candidate.edges ?? []) {
    const pair = pairOf(edge, nodeIds);
    if (pair === null || !pairs.has(pair) || drawn.has(pair)) {
      const reason = pair !== null && drawn.has(pair) ? 'is drawn twice' : 'is not a blocker pair of the packet between two nodes of the page';
      findings.push({ rule: 'frontier-map/edge-added', element: edge.id, message: `the edge from ${edge.from} to ${edge.to} ${reason}` });
    } else {
      drawn.add(pair);
    }
  }
  for (const pair of pairs) {
    if (!drawn.has(pair)) {
      const [blocker, ticket] = pair.split('-');
      findings.push({ rule: 'frontier-map/edge-dropped', element: `b${pair}`, message: `ticket ${blocker} blocks ${ticket} in the packet and the page has no edge for it` });
    }
  }
  return findings;
}

/** Rules that hold only on one scope page, by the name `--page` takes. */
const PAGE_RULES = { 'frontier-map': frontierMapFindings };

/** The subtitle says what the page was drawn from; it must say what the packet says. */
function subtitleFindings(candidate, packet) {
  const subtitle = typeof candidate.meta?.subtitle === 'string' ? candidate.meta.subtitle : '';
  const wanted = [`Effort ${packet.effort}`];
  if (packet.commit === null) wanted.push('not in a git repository');
  else wanted.push(`commit ${packet.commit.slice(0, 7)}`, packet.dirty ? 'uncommitted changes in the effort' : 'no uncommitted changes');
  const missing = wanted.filter((part) => !subtitle.includes(part));
  return missing.length === 0
    ? []
    : [{ rule: 'page/subtitle', message: `the subtitle must state what the packet was read from: it lacks "${missing.join('", "')}"` }];
}

function currentCommit(cwd) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

function findingsFor(candidate, packet, page, cwd) {
  const faults = [...subtitleFindings(candidate, packet)];
  const ranges = citableRanges(packet);
  // every node is a primary element: it must say where it was read from
  for (const node of candidate.nodes) {
    const ofSource = sourceFindings(node, packet, ranges);
    faults.push(...ofSource.map((finding) => ({ ...finding, element: node.id })));
    if (TICKET_NODE.test(node.id)) {
      // a source the packet does not hold is reported once, not again as the wrong lines of a ticket
      const ofTicket = ticketFindings(node, packet).filter((finding) => finding.rule !== 'ticket/source' || ofSource.length === 0);
      faults.push(...ofTicket.map((finding) => ({ ...finding, element: node.id })));
    }
  }
  // a page's own rules say more about its edges than the general rule does, so they replace it
  faults.push(...(page ? PAGE_RULES[page](candidate, packet) : blockerFindings(candidate, packet)));
  // (the rules for edges taken from a graph join here, with the ticket scope page)

  const warnings = [];
  const head = currentCommit(cwd);
  if (head !== null && packet.commit && head !== packet.commit) {
    warnings.push({
      rule: 'packet/stale-commit',
      message: `the packet was read at commit ${packet.commit.slice(0, 7)} and the repository is now at ${head.slice(0, 7)}`,
    });
  }
  const shaped = (level) => ({ rule, message, element }) => ({ rule, level, message, ...(element ? { element } : {}) });
  // a warning does not stop the page, so the page has to carry it: in a card, word for word
  const cardItems = (candidate.cards ?? []).flatMap((card) => card.items ?? []);
  const displayed = ({ message }) => cardItems.some((item) => typeof item === 'string' && item.includes(message));
  return [
    ...faults.map(shaped('fault')),
    ...warnings.map((warning) => ({ ...shaped('warning')(warning), displayed: displayed(warning) })),
  ];
}

function parseArgs(args) {
  const paths = [];
  let page = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--page') {
      page = args[i + 1];
      i += 1;
      if (!Object.hasOwn(PAGE_RULES, page ?? '')) {
        throw new Unanswerable(`no page rules named "${page}"; known: ${Object.keys(PAGE_RULES).join(', ')}`);
      }
    } else if (args[i].startsWith('--')) throw new Unanswerable(USAGE);
    else paths.push(args[i]);
  }
  // a third path, the graph file, arrives with the ticket scope page
  if (paths.length !== 2) throw new Unanswerable(USAGE);
  return { candidatePath: paths[0], packetPath: paths[1], page };
}

/** Runs `check` on its arguments and returns what to print and the exit code. */
export function check(args, cwd = process.cwd()) {
  try {
    const { candidatePath, packetPath, page } = parseArgs(args);
    const candidate = readJson(candidatePath, 'candidate');
    const packet = readJson(packetPath, 'scope packet');
    if (!Array.isArray(packet?.tickets)) throw new Unanswerable(`${packetPath} is not a scope packet: it has no tickets`);
    if (!Array.isArray(candidate?.nodes)) throw new Unanswerable(`${candidatePath} is not a candidate with nodes`);
    const wellFormed =
      candidate.nodes.every((node) => typeof node?.id === 'string') &&
      (candidate.edges ?? []).every((edge) => edge !== null && typeof edge === 'object') &&
      packet.tickets.every((ticket) => Array.isArray(ticket?.blockers) && ticket.header && typeof ticket.title === 'string');
    if (!wellFormed) throw new Unanswerable('a node without an id, an edge that is no object, or a ticket without blockers, header or title: not a candidate and a scope packet');
    const findings = findingsFor(candidate, packet, page, cwd);
    const faults = findings.filter((finding) => finding.level === 'fault').length;
    return { output: { findings, faults, warnings: findings.length - faults }, exitCode: faults > 0 ? 1 : 0 };
  } catch (error) {
    if (!(error instanceof Unanswerable)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}
