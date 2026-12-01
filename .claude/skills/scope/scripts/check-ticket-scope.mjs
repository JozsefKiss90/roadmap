// The rules of the ticket scope page: an explainer about one ticket, held to
// what the helper's `ticket` prints for it from the packet and the graph.
// Panels have fixed ids, a fixed order and fixed kinds of block, so that
// nothing can be stated where no rule reads it. A finding names its panel.
import { citedIn, elementsOf, panelStructureFindings, sourcesById, textsOf } from './check-explainer.mjs';
import { INFERRED_ITEM, ambiguousNoteFindings, relationFault } from './check-graph.mjs';
import { relationsBetween, strongest } from './graph.mjs';
import { placeKey, ticketScope } from './ticket.mjs';

/** Every panel of the page in its order, with the kinds of block it takes. */
const PANELS = {
  question: ['facts', 'prose'],
  blockers: ['list'],
  dependents: ['list'],
  linked: ['list'],
  related: ['list'],
  inferred: ['callout', 'list'],
  faults: ['list'],
  'drawn-from': ['list'],
};
const REQUIRED = ['question', 'drawn-from'];
/** The panels in which every item must cite a declared source. In `linked`, a file with no lines is named instead. */
export const CONTENT_PANELS = ['question', 'blockers', 'dependents', 'related', 'inferred'];
const FACTS = ['Type', 'Status'];
const NO_STATUS = 'no status';
const TICKET_ITEM = /^\*\*(\d+[a-z]?)[ *]/;
const NAMED_FILE = /`([^`]+)`/g;

export const keyOfSource = ({ path, line, end_line }) => `${path}:${line}-${end_line}`;
export const whereIs = (place) =>
  place.line === null ? place.file : `${place.file}:${place.line}-${place.end_line}${place.heading ? ` (${place.heading})` : ''}`;
const short = (text) => `"${String(text).slice(0, 60)}"`;
const panelOf = (candidate, id) => candidate.panels.find((entry) => entry.id === id);

/** A panel's elements, each with the declared sources it cites and the ids it cites them by. */
export function itemsOf(candidate, id) {
  const sources = sourcesById(candidate);
  const panel = panelOf(candidate, id);
  if (!panel) return [];
  return elementsOf(panel).map((text) => {
    const refs = citedIn(text);
    return { text, refs, sources: refs.flatMap((ref) => (sources.has(ref) ? [sources.get(ref)] : [])) };
  });
}

const structureFindings = (candidate) =>
  panelStructureFindings(candidate, { page: 'ticket-scope', title: 'ticket scope page', panels: PANELS, required: REQUIRED, facts: FACTS });

function questionFindings(candidate, scope) {
  const at = (rule, message) => ({ rule, element: 'question', message });
  const findings = [];
  const entries = (panelOf(candidate, 'question')?.blocks ?? []).filter((block) => block.type === 'facts').flatMap((block) => block.entries);
  const stated = (key) => entries.find((entry) => entry?.key === key)?.value ?? null;
  const wanted = { Type: ['ticket/type', scope.ticket.type], Status: ['ticket/status', scope.ticket.status ?? NO_STATUS] };
  for (const [key, [rule, value]] of Object.entries(wanted)) {
    if (stated(key) !== value) {
      findings.push(at(rule, `the "question" panel must state "${key}" as the packet has it, "${value}"; it has ${stated(key) === null ? 'none' : `"${stated(key)}"`}`));
    }
  }
  const cited = itemsOf(candidate, 'question').flatMap((item) => item.sources);
  const question = scope.ticket.question;
  if (!cited.some((source) => keyOfSource(source) === placeKey(question)) || cited.some((source) => source.path !== scope.ticket.file)) {
    findings.push(at('ticket-scope/question', `the "question" panel must cite the ticket's question, ${whereIs(question)}, and nothing outside the ticket's file`));
  }
  return findings;
}

/**
 * A panel of tickets, `blockers` or `dependents`: one item for each ticket the
 * packet has there and for no other, named, with its status, citing its place.
 */
function ticketPanelFindings(candidate, panel, entries, { one, relation, cites }) {
  const at = (rule, message) => ({ rule, element: panel, message });
  const findings = [];
  const items = itemsOf(candidate, panel).map((item) => ({ ...item, number: item.text.match(TICKET_ITEM)?.[1] ?? null }));
  const used = new Set();
  for (const entry of entries) {
    const item = items.find((candidateItem) => candidateItem.number === entry.number);
    if (!item) {
      findings.push(at(`ticket-scope/${one}-dropped`, `ticket ${entry.number} ${relation} in the packet and is not in the "${panel}" panel`));
      continue;
    }
    used.add(item);
    const named = `**${entry.number} ${entry.title}** · `;
    const status = entry.status ?? NO_STATUS;
    if (!item.text.startsWith(named)) {
      findings.push(at('ticket/title', `the item for ticket ${entry.number} must begin "${named}${status}"`));
    } else if (!new RegExp(`^${status.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(item.text.slice(named.length))) {
      findings.push(at('ticket/status', `the item for ticket ${entry.number} must state its status as the packet has it, "${status}"`));
    }
    if (!item.sources.some((source) => keyOfSource(source) === placeKey(entry.cite))) {
      findings.push(at('ticket/source', `the item for ticket ${entry.number} must cite ${cites(entry)}, ${whereIs(entry.cite)}`));
    }
  }
  for (const item of items) {
    if (!used.has(item)) {
      findings.push(at(`ticket-scope/${one}-added`, `the "${panel}" panel has an item the packet does not bear out, or a second one for a ticket: ${short(item.text)}`));
    }
  }
  return findings;
}

/** Each place wanted in a panel is cited there, or named there when it has no lines to cite. */
function droppedFindings(candidate, panel, wanted) {
  const items = itemsOf(candidate, panel);
  const cited = new Set(items.flatMap((item) => item.sources.map(keyOfSource)));
  const shown = (place) => (place.line === null ? items.some((item) => item.text.includes(`\`${place.file}\``)) : cited.has(placeKey(place)));
  return wanted
    .filter((entry) => !shown(entry.place))
    .map((entry) => ({
      rule: 'ticket-scope/item-dropped',
      element: panel,
      message: `${whereIs(entry.place)} belongs in the "${panel}" panel and is not ${entry.place.line === null ? 'named there in backticks' : 'cited there'}`,
    }));
}

function linkedFindings(candidate, scope) {
  const at = (rule, message) => ({ rule, element: 'linked', message });
  const linked = new Set(scope.linked.map((entry) => placeKey(entry.place)));
  const unlined = new Set(scope.linked.filter((entry) => entry.place.line === null).map((entry) => entry.place.file));
  const findings = [];
  for (const item of itemsOf(candidate, 'linked')) {
    if (item.sources.length < item.refs.length) {
      findings.push(at('source/missing', `an item of the panel "linked" cites a source the page does not declare: ${short(item.text)}`));
    }
    for (const source of item.sources) {
      if (!linked.has(keyOfSource(source))) findings.push(at('ticket-scope/not-linked', `the packet has no link between the ticket and ${keyOfSource(source)}`));
    }
    if (item.refs.length === 0) {
      const named = [...item.text.matchAll(NAMED_FILE)].map((match) => match[1]);
      if (named.length === 0 || named.some((file) => !unlined.has(file))) {
        findings.push(at('ticket-scope/not-linked', `an item of the "linked" panel cites no source, so it must name in backticks a file the packet links the ticket to and holds no lines of, and no other: ${short(item.text)}`));
      }
    }
  }
  return [...findings, ...droppedFindings(candidate, 'linked', scope.linked)];
}

/** The `related` and `inferred` panels: every place cited is one the graph relates to the ticket, under the right tag. */
function graphPanelFindings(candidate, scope, graph, panel) {
  const inferredPanel = panel === 'inferred';
  const listed = new Set(scope.graph[panel].map((entry) => placeKey(entry.place)));
  const other = new Set(scope.graph[inferredPanel ? 'related' : 'inferred'].map((entry) => placeKey(entry.place)));
  const findings = [];
  for (const item of itemsOf(candidate, panel)) {
    if (inferredPanel && !item.text.startsWith(INFERRED_ITEM)) {
      findings.push({ rule: 'graph/inferred-unmarked', element: panel, message: `an item of the "inferred" panel must begin with "${INFERRED_ITEM}": ${short(item.text)}` });
      continue;
    }
    for (const source of item.sources) {
      const key = keyOfSource(source);
      if (listed.has(key)) continue;
      const what = `the relation of the ticket to ${key}`;
      // the tag the graph gives the place, as this panel would have to mark it
      const tag = other.has(key) ? (inferredPanel ? 'EXTRACTED' : 'INFERRED') : strongest(relationsBetween(graph, { path: scope.ticket.file, whole: true }, source));
      const fault = (tag === 'AMBIGUOUS' || other.has(key) ? relationFault(tag, inferredPanel, what) : null) ?? {
        rule: 'graph/relation-missing',
        message: `${what} is not one the helper's \`ticket\` lists from the graph: cite a place it prints`,
      };
      findings.push({ ...fault, element: panel });
    }
  }
  return [...findings, ...droppedFindings(candidate, panel, scope.graph[panel])];
}

function faultsFindings(candidate, scope) {
  const panel = panelOf(candidate, 'faults');
  const wanted = scope.faults.length > 0 ? `Faults (${scope.faults.length})` : null;
  const at = (message) => [{ rule: 'ticket-scope/faults', element: 'faults', message }];
  if ((panel?.title ?? null) !== wanted) {
    return at(wanted ? `the packet has ${scope.faults.length} faults that name this ticket: the page needs a panel "faults" titled "${wanted}"` : 'no fault of the packet names this ticket, and the page has a faults panel');
  }
  const messages = scope.faults.map((fault) => fault.message).sort();
  if (panel && elementsOf(panel).slice().sort().join('\n') !== messages.join('\n')) {
    return at('the items of the "faults" panel must be the messages of the packet\'s faults for this ticket, word for word, one each');
  }
  return [];
}

/** The rules of the ticket scope page. `context` carries the graph and the ticket's number. */
export function ticketScopeFindings(candidate, packet, { graph, ticket }) {
  const scope = ticketScope(packet, ticket, graph);
  const findings = [];
  const title = `Ticket ${scope.ticket.number}: ${scope.ticket.title}`;
  if (candidate.meta?.title !== title) {
    findings.push({ rule: 'ticket-scope/title', message: `the page must be titled "${title}"` });
  }
  findings.push(
    ...structureFindings(candidate),
    ...questionFindings(candidate, scope),
    ...ticketPanelFindings(candidate, 'blockers', scope.blockers, {
      one: 'blocker',
      relation: 'blocks this ticket',
      cites: (blocker) => (blocker.answered ? 'its answer' : 'its header, since it has no answer'),
    }),
    ...ticketPanelFindings(candidate, 'dependents', scope.dependents, { one: 'dependent', relation: 'rests on this ticket', cites: () => 'its header' }),
    ...linkedFindings(candidate, scope),
    ...graphPanelFindings(candidate, scope, graph, 'related'),
    ...graphPanelFindings(candidate, scope, graph, 'inferred'),
    ...faultsFindings(candidate, scope),
    ...ambiguousNoteFindings(scope.graph.ambiguous, textsOf(candidate)),
  );
  return findings;
}
