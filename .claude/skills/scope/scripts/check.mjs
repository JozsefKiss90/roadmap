// The grounding check of the scope helper: compares an Archify candidate with
// the scope packet it was drawn from and lists what on the candidate the packet
// does not bear out, and with the effort's graph, what the graph does not bear
// out either. It reads the files it is given, asks git one question and, for a
// graph, looks at the age of the effort's files.
//
//   node scope.mjs check <candidate.json> <packet.json> [<graph.json>] [--page <page>] [--ticket <number>] [--concept <name>]
//
// Exit codes: 0 no fault (warnings may be printed), 1 at least one fault,
// 2 the request could not be answered (the JSON printed has an `error`).
import { execFileSync } from 'node:child_process';
import { NoRadius } from './blast.mjs';
import { CONTENT_PANELS as BLAST_PANELS, blastRadiusFindings, citablePlaces } from './check-blast-radius.mjs';
import { decisionTraceFindings } from './check-decision-trace.mjs';
import { explainerShapeError, explainerSourceFindings, isExplainer, textsOf } from './check-explainer.mjs';
import { INFERRED_LABEL, ambiguousBetweenNodes, ambiguousNoteFindings, graphEdgeFindings, staleGraphWarnings } from './check-graph.mjs';
import { skillChainFindings } from './check-skill-chain.mjs';
import { sourceFindings as sourcesFindings, where } from './check-sources.mjs';
import { CONTENT_PANELS, ticketScopeFindings } from './check-ticket-scope.mjs';
import { Unanswerable, readJson } from './common.mjs';
import { graphAt, packetAt } from './ticket.mjs';

const USAGE = 'usage: scope.mjs check <candidate.json> <packet.json> [<graph.json>] [--page <page>] [--ticket <number>] [--concept <name>]';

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

/** Outside git nothing is committed, so every file counts as uncommitted. */
const isUncommitted = (packet, path) => packet.commit === null || (packet.uncommitted ?? []).includes(path);

const sourceFindings = (node, packet, ranges) =>
  sourcesFindings(node.id, sourcesOf(node), {
    ranges,
    isUncommitted: (path) => isUncommitted(packet, path),
    nameIt: () => 'name it at the end of the explanation instead',
  });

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

/** A blocker the packet states is a fact, so its edge is not to be marked as something the graph inferred. */
function markedInferredFindings(candidate, packet) {
  const pairs = blockerPairs(packet);
  const nodeIds = new Set(candidate.nodes.map((node) => node.id));
  return (candidate.edges ?? [])
    .filter((edge) => pairs.has(pairOf(edge, nodeIds)) && typeof edge.label === 'string' && INFERRED_LABEL.test(edge.label))
    .map((edge) => ({
      rule: 'ticket/blockers',
      element: edge.id,
      message: `the edge from ${edge.from} to ${edge.to} is a blocker the packet states: it must not be labelled inferred`,
    }));
}

/** An edge between two ticket nodes states that the first blocks the second. */
function blockerFindings(candidate, packet) {
  const pairs = blockerPairs(packet);
  const nodeIds = new Set(candidate.nodes.map((node) => node.id));
  const findings = markedInferredFindings(candidate, packet);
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
  const findings = markedInferredFindings(candidate, packet);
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
const PAGE_RULES = {
  'blast-radius': blastRadiusFindings,
  'decision-trace': decisionTraceFindings,
  'frontier-map': frontierMapFindings,
  'skill-chain': skillChainFindings,
  'ticket-scope': ticketScopeFindings,
};
/** The pages drawn as explainers, each with the panels whose items must cite a source. */
const EXPLAINER_PANELS = { 'blast-radius': BLAST_PANELS, 'ticket-scope': CONTENT_PANELS };
/** The places a page's helper read from files the packet holds no lines of, which the page may then cite. */
const READ_PLACES = { 'blast-radius': citablePlaces };

/** The citable ranges with those places added, for the files the packet does not hold. */
function withReadPlaces(ranges, places) {
  const all = new Map(ranges);
  for (const { file, line, end_line } of places) {
    if (!ranges.has(file) && line !== null) all.set(file, [...(all.get(file) ?? []), { line, end_line }]);
  }
  return all;
}

/** The subtitle says what the page was drawn from; it must say what the packet says. */
function subtitleFindings(candidate, packet) {
  // an explainer has no subtitle: its scope line under the conclusion stands for it
  const stated = isExplainer(candidate) ? candidate.answer?.scope : candidate.meta?.subtitle;
  const subtitle = typeof stated === 'string' ? stated : '';
  // a skills packet names the folder it read where an effort's packet names the effort
  const ofSkills = Array.isArray(packet.skills);
  const wanted = [ofSkills ? `Skills ${packet.skills_folder}` : `Effort ${packet.effort}`];
  if (packet.commit === null) wanted.push('not in a git repository');
  else wanted.push(`commit ${packet.commit.slice(0, 7)}`, packet.dirty ? `uncommitted changes in the ${ofSkills ? 'skills' : 'effort'}` : 'no uncommitted changes');
  // the whole line, part for part: a line that only contains the parts can say the opposite
  const parts = subtitle.split(' · ');
  const drawn = parts.pop() ?? '';
  return parts.join(' · ') === wanted.join(' · ') && /^drawn \d{4}-\d{2}-\d{2}$/.test(drawn)
    ? []
    : [{ rule: 'page/subtitle', message: `the subtitle must read "${wanted.join(' · ')} · drawn <YYYY-MM-DD>": that is what the packet was read from` }];
}

function currentCommit(cwd) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

/**
 * The places a node cites, for looking them up in a graph. A node that cites a
 * ticket's header stands for the whole ticket, so for every line of its file.
 */
function placesIn(packet) {
  const headers = new Set((packet.tickets ?? []).map((ticket) => `${ticket.file}:${ticket.header.line}-${ticket.header.end_line}`));
  return (node) => sourcesOf(node).map((source) => ({ ...source, whole: headers.has(where(source)) }));
}

/** With no page named: a diagram's edges are the packet's blocker pairs, or relations the graph bears out. */
function edgeFindings(candidate, packet, graph) {
  if (isExplainer(candidate)) return [];
  if (graph === null) return blockerFindings(candidate, packet);
  const pairs = blockerPairs(packet);
  const nodeIds = new Set(candidate.nodes.map((node) => node.id));
  const placesOf = placesIn(packet);
  return [
    ...markedInferredFindings(candidate, packet),
    ...graphEdgeFindings(candidate, graph, { placesOf, stated: (edge) => pairs.has(pairOf(edge, nodeIds)) }),
    ...ambiguousNoteFindings(ambiguousBetweenNodes(candidate, graph, placesOf), textsOf(candidate)),
  ];
}

function findingsFor(candidate, packet, page, cwd, { graph = null, graphPath = null, ticket = null, concept = null } = {}) {
  const faults = [...subtitleFindings(candidate, packet)];
  const ranges = citableRanges(packet);
  if (isExplainer(candidate)) {
    const citable = READ_PLACES[page] ? withReadPlaces(ranges, READ_PLACES[page](packet, { graph, concept })) : ranges;
    faults.push(...explainerSourceFindings(candidate, { ranges: citable, graph, panels: EXPLAINER_PANELS[page] ?? [] }));
  }
  // every node is a primary element: it must say where it was read from
  for (const node of candidate.nodes ?? []) {
    const ofSource = sourceFindings(node, packet, ranges);
    faults.push(...ofSource.map((finding) => ({ ...finding, element: node.id })));
    if (TICKET_NODE.test(node.id)) {
      // a source the packet does not hold is reported once, not again as the wrong lines of a ticket
      const ofTicket = ticketFindings(node, packet).filter((finding) => finding.rule !== 'ticket/source' || ofSource.length === 0);
      faults.push(...ofTicket.map((finding) => ({ ...finding, element: node.id })));
    }
  }
  // a page's own rules say more about its edges than the general rule does, so they replace it
  const context = { graph, ticket, concept, cwd, ranges, placesOf: placesIn(packet) };
  faults.push(...(page ? PAGE_RULES[page](candidate, packet, context) : edgeFindings(candidate, packet, graph)));

  const warnings = [];
  const head = currentCommit(cwd);
  if (head !== null && packet.commit && head !== packet.commit) {
    warnings.push({
      rule: 'packet/stale-commit',
      message: `the packet was read at commit ${packet.commit.slice(0, 7)} and the repository is now at ${head.slice(0, 7)}`,
    });
  }
  if (graphPath !== null) warnings.push(...staleGraphWarnings(graphPath, packet, cwd, graph));
  const shaped = (level) => ({ rule, message, element }) => ({ rule, level, message, ...(element ? { element } : {}) });
  // a warning does not stop the page, so the page has to carry it, word for word: in a card, or in an explainer's panel
  const texts = textsOf(candidate);
  const displayed = ({ message }) => texts.some((text) => text.includes(message));
  return [
    ...faults.map(shaped('fault')),
    ...warnings.map((warning) => ({ ...shaped('warning')(warning), displayed: displayed(warning) })),
  ];
}

function parseArgs(args) {
  const paths = [];
  let page = null;
  let ticket = null;
  let concept = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--ticket') {
      ticket = args[i + 1] ?? null;
      i += 1;
    } else if (args[i] === '--concept') {
      concept = args[i + 1] ?? null;
      i += 1;
    } else if (args[i] === '--page') {
      page = args[i + 1];
      i += 1;
      if (!Object.hasOwn(PAGE_RULES, page ?? '')) {
        throw new Unanswerable(`no page rules named "${page}"; known: ${Object.keys(PAGE_RULES).join(', ')}`);
      }
    } else if (args[i].startsWith('--')) throw new Unanswerable(USAGE);
    else paths.push(args[i]);
  }
  if (paths.length < 2 || paths.length > 3) throw new Unanswerable(USAGE);
  if (page === 'ticket-scope' && (paths.length < 3 || ticket === null)) {
    throw new Unanswerable('the ticket scope page is checked against the graph of its effort, as a third path, and with --ticket <number>');
  }
  if (page === 'blast-radius' && (paths.length < 3 || concept === null)) {
    throw new Unanswerable('the blast radius page is checked against the graph of its effort, as a third path, and with --concept <name>');
  }
  if (page === 'decision-trace' && ticket === null) throw new Unanswerable('the decision trace is checked with --ticket <number>, the ticket that settled the decision');
  if (page !== 'ticket-scope' && page !== 'decision-trace' && ticket !== null) throw new Unanswerable('--ticket goes with --page ticket-scope or decision-trace');
  if (page !== 'blast-radius' && concept !== null) throw new Unanswerable('--concept goes with --page blast-radius');
  return { candidatePath: paths[0], packetPath: paths[1], graphPath: paths[2] ?? null, page, ticket, concept };
}

/** Runs `check` on its arguments and returns what to print and the exit code. */
export function check(args, cwd = process.cwd()) {
  try {
    const { candidatePath, packetPath, graphPath, page, ticket, concept } = parseArgs(args);
    const candidate = readJson(candidatePath, 'candidate');
    const read = readJson(packetPath, 'scope packet');
    const ofSkills = Array.isArray(read?.skills);
    if (ofSkills !== (page === 'skill-chain')) throw new Unanswerable('a skills packet is checked with --page skill-chain, and that page with no other packet');
    const packet = ofSkills ? read : packetAt(packetPath);
    const graph = graphPath === null ? null : graphAt(graphPath);
    // an explainer has panels where a native diagram has nodes
    const explainer = isExplainer(candidate) && Array.isArray(candidate.panels);
    // a timeline has events where other native diagrams have nodes; only the decision trace is one
    const timeline = candidate?.diagram_type === 'timeline' && Array.isArray(candidate.events);
    if (timeline !== (page === 'decision-trace')) throw new Unanswerable('a timeline is checked with --page decision-trace, and that page is a timeline');
    if (!explainer && !timeline && !Array.isArray(candidate?.nodes)) throw new Unanswerable(`${candidatePath} is not a candidate with nodes, nor an explainer with panels`);
    if (page !== null && explainer !== Object.hasOwn(EXPLAINER_PANELS, page)) {
      throw new Unanswerable(`--page ${page} checks ${Object.hasOwn(EXPLAINER_PANELS, page) ? 'an explainer' : 'a native diagram'}, and ${candidatePath} is not one`);
    }
    // an explainer's text is free: only the rules of the page it is can say whether it is grounded
    if (explainer && page === null) throw new Unanswerable(`an explainer is checked as the page it is: name it with --page (${Object.keys(EXPLAINER_PANELS).join(', ')})`);
    const misshapen = explainer ? explainerShapeError(candidate) : null;
    if (misshapen !== null) throw new Unanswerable(`${candidatePath} is not an explainer the rules can read: ${misshapen}`);
    const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
    const listOf = (value, sound) => value === undefined || (Array.isArray(value) && value.every(sound));
    if (!listOf(candidate.cards, (card) => isObject(card) && listOf(card.items, (item) => typeof item === 'string')) || !listOf(candidate.events, isObject) || !listOf(candidate.lanes, isObject)) {
      throw new Unanswerable(`${candidatePath} is not a candidate the rules can read: its cards, events and lanes are lists of objects, and a card's items are text`);
    }
    const wellFormed =
      (candidate.nodes ?? []).every((node) => typeof node?.id === 'string') &&
      (candidate.edges ?? []).every((edge) => edge !== null && typeof edge === 'object') &&
      (packet.tickets ?? []).every((ticket) => Array.isArray(ticket?.blockers) && ticket.header && typeof ticket.title === 'string');
    if (!wellFormed) throw new Unanswerable('a node without an id, an edge that is no object, or a ticket without blockers, header or title: not a candidate and a scope packet');
    const findings = findingsFor(candidate, packet, page, cwd, { graph, graphPath, ticket, concept });
    const faults = findings.filter((finding) => finding.level === 'fault').length;
    return { output: { findings, faults, warnings: findings.length - faults }, exitCode: faults > 0 ? 1 : 0 };
  } catch (error) {
    // a concept the graph cannot name once is a request `check` cannot answer either
    if (!(error instanceof Unanswerable) && !(error instanceof NoRadius)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}
