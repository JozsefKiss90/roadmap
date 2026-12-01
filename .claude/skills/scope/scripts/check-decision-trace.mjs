// The rules of the decision trace: a timeline of one decision, held to what the
// helper's `trace` prints for it from the packet and the graph. Every step is
// one event with the step's id, at the step's time, citing the step's place.
import { textsOf } from './check-explainer.mjs';
import { INFERRED_ITEM, ambiguousNoteFindings, relationFault } from './check-graph.mjs';
import { sourceFindings, where } from './check-sources.mjs';
import { placeKey } from './ticket.mjs';
import { decisionTrace, isUncommittedFile } from './trace.mjs';

/** The lanes of the page in their order, each with its label. */
export const LANES = {
  ticket: 'Ticket',
  map: 'Wayfinding map',
  spec: 'Specs',
  linked: 'Linked from the ticket',
  graph: 'Related by the graph',
  inferred: 'Inferred by the graph',
};
/** The lane each kind of step is drawn in. */
export const LANE_OF = { answer: 'ticket', map: 'map', spec: 'spec', linked: 'linked', related: 'graph', inferred: 'inferred' };
/** What a place the decision was carried to says of it, at the start of its event's title. */
export const VERDICTS = ['Restates · ', 'Differs · ', 'Not settled · ', 'Touches · '];
/** The verdicts that set the place against the ticket, so that both must be cited. */
const AGAINST = ['Differs · ', 'Not settled · '];
/** What the page says of its times, word for word: they are not when the decision travelled. */
export const TIMES_NOTE = 'Each event stands at the time its cited lines last changed, not when the decision reached that place';
/** What an event says, word for word, of a spec section the graph relates to the decision and no ticket is linked from. */
export const NO_TICKET_NOTE = 'No ticket is linked from this section.';
/** How an event names a file that cannot be cited through Archify, anywhere in its detail. */
const TEXT_SOURCES = /Source: (\S.*?):(\d+)-(\d+) \(uncommitted\)/g;
const CARDS = ['How to read this', 'Drawn from'];
const FAULTS_CARD = /^Faults\b/;

/** An event's sources, whichever of the two forms each is written in. */
function sourcesOf(event) {
  const verified = (Array.isArray(event.sources) ? event.sources : []).map((source) => ({
    form: 'verified',
    path: source?.path,
    line: source?.line,
    end_line: source?.end_line ?? source?.line,
  }));
  const text = [...(typeof event.detail === 'string' ? event.detail : '').matchAll(TEXT_SOURCES)].map((match) => ({
    form: 'text',
    path: match[1],
    line: Number(match[2]),
    end_line: Number(match[3]),
  }));
  return [...verified, ...text];
}

function eventFindings(event, step, answer, { packet, ranges, graph, cwd }) {
  const findings = [];
  const sources = sourcesOf(event);
  const detail = typeof event.detail === 'string' ? event.detail : '';
  const cites = (place) => sources.some((source) => where(source) === placeKey(place));
  if (step.place.line === null) {
    // a file with no lines where the helper runs can only be named
    if (!detail.includes(`\`${step.place.file}\``)) {
      findings.push({ rule: 'decision-trace/source', message: `"${event.id}" must name its step's file in its detail, in backticks: \`${step.place.file}\`` });
    }
  } else {
    const ofSources = sourceFindings(event.id, sources, {
      ranges,
      graph,
      isUncommitted: (path) => isUncommittedFile(packet, path, cwd),
      nameIt: (source) => `name it in the detail as "Source: ${where(source)} (uncommitted)"`,
    });
    findings.push(...ofSources);
    if (ofSources.length === 0 && !cites(step.place)) {
      findings.push({ rule: 'decision-trace/source', message: `"${event.id}" must cite its step's place, ${placeKey(step.place)}` });
    }
  }
  if (step.at === null) {
    findings.push({ rule: 'decision-trace/time', message: `\`trace\` could not read when ${step.place.file} was last changed: run it and \`check\` from the repository root, with the file in place` });
  } else if (event.at !== step.at) {
    findings.push({ rule: 'decision-trace/time', message: `"${event.id}" must stand at ${step.at}, when its lines were last changed; it has ${event.at}` });
  }
  if (event.lane !== LANE_OF[step.kind]) {
    findings.push({ rule: 'decision-trace/lane', message: `"${event.id}" belongs in the lane "${LANE_OF[step.kind]}"` });
  }
  const title = typeof event.title === 'string' ? event.title : '';
  const marked = title.startsWith(INFERRED_ITEM);
  const fault = relationFault(step.kind === 'inferred' ? 'INFERRED' : 'EXTRACTED', marked, `the step "${event.id}"`);
  if (fault && (step.kind === 'inferred' || marked)) findings.push(fault);
  let kind = step.kind === 'answer' ? 'action' : 'default';
  if (step.kind !== 'answer' && step.kind !== 'map') {
    const rest = marked ? title.slice(INFERRED_ITEM.length) : title;
    const verdict = VERDICTS.find((word) => rest.startsWith(word));
    if (!verdict) {
      findings.push({ rule: 'decision-trace/verdict', message: `the title of "${event.id}" must begin with what the place says of the decision: "${VERDICTS.join('", "')}"` });
    } else if (AGAINST.includes(verdict)) {
      kind = 'alert';
      if (!cites(answer.place)) {
        findings.push({ rule: 'decision-trace/both-sources', message: `"${event.id}" sets a place against the ticket: it must cite the ticket's answer, ${placeKey(answer.place)}, beside its own place` });
      }
    }
  }
  if ((event.kind ?? 'default') !== kind) {
    findings.push({ rule: 'decision-trace/kind', message: `"${event.id}" is drawn as "${kind}": \`action\` for the answer, \`alert\` for a place that differs or is not settled, otherwise \`default\`` });
  }
  if (detail.includes(NO_TICKET_NOTE) !== (step.no_ticket_linked === true)) {
    findings.push({
      rule: 'decision-trace/no-ticket',
      message: step.no_ticket_linked
        ? `the packet has no link to any ticket in ${placeKey(step.place)}: the detail of "${event.id}" must say, word for word, "${NO_TICKET_NOTE}"`
        : `"${event.id}" says no ticket is linked from its section, and the packet does not bear that out`,
    });
  }
  return findings.map((finding) => ({ ...finding, element: event.id }));
}

/** The lanes are those the steps use, in the page's order, under their fixed labels. */
function laneFindings(candidate, traced) {
  const used = Object.keys(LANES).filter((id) => traced.steps.some((step) => LANE_OF[step.kind] === id));
  const wanted = used.map((id) => `${id}: ${LANES[id]}`);
  const drawn = (Array.isArray(candidate.lanes) ? candidate.lanes : []).map((lane) => `${lane?.id}: ${lane?.label}`);
  return drawn.join('\n') === wanted.join('\n') ? [] : [{ rule: 'decision-trace/lane', message: `the lanes must be, in this order: ${wanted.join(', ')}` }];
}

/** The cards are the page's own, once each; the faults card is there exactly when the ticket has faults. */
function cardFindings(candidate, traced) {
  const titles = (candidate.cards ?? []).map((card) => card?.title ?? '');
  const findings = [];
  for (const title of titles.filter((entry) => !CARDS.includes(entry) && !FAULTS_CARD.test(entry))) {
    findings.push({ rule: 'decision-trace/card', message: `"${title}" is not a card of the decision trace: it has "${CARDS.join('", "')}" and, with faults, "Faults (<count>)"` });
  }
  for (const title of CARDS) {
    if (titles.filter((entry) => entry === title).length !== 1) findings.push({ rule: 'decision-trace/card', message: `the page has the card "${title}" once` });
  }
  const wanted = traced.faults.length > 0 ? [`Faults (${traced.faults.length})`] : [];
  if (titles.filter((entry) => FAULTS_CARD.test(entry)).join('\n') !== wanted.join('\n')) {
    findings.push({
      rule: 'decision-trace/faults',
      message: wanted.length > 0 ? `the packet has ${traced.faults.length} faults that name this ticket: the page needs one card titled "${wanted[0]}"` : 'no fault of the packet names this ticket, and the page has a faults card',
    });
  }
  return findings;
}

/** The rules of the decision trace. `context` carries the graph, the ticket's number, the citable ranges and where to ask git. */
export function decisionTraceFindings(candidate, packet, { graph, ticket, ranges, cwd }) {
  const traced = decisionTrace(packet, ticket, graph, cwd);
  const findings = [];
  const title = `Decision trace: ${traced.ticket.number} ${traced.ticket.title}`;
  if (candidate.meta?.title !== title) findings.push({ rule: 'decision-trace/title', message: `the page must be titled "${title}"` });
  if (candidate.meta?.evidence !== 'observed') {
    findings.push({ rule: 'decision-trace/evidence', message: 'the trace states times git and the files give: `meta.evidence` must be "observed"' });
  }
  findings.push(...laneFindings(candidate, traced));
  const steps = new Map(traced.steps.map((step) => [step.id, step]));
  const answer = steps.get('answer');
  // a place `trace` prints in a file outside the effort was read from that file, so it can be cited
  const citable = new Map(ranges);
  for (const { place } of traced.steps) {
    if (!ranges.has(place.file) && place.line !== null) citable.set(place.file, [...(citable.get(place.file) ?? []), { line: place.line, end_line: place.end_line }]);
  }
  const drawn = new Set();
  for (const event of candidate.events) {
    const step = steps.get(event?.id);
    if (!step || drawn.has(event.id)) {
      findings.push({ rule: 'decision-trace/event-added', element: event?.id, message: `"${event?.id}" is no step \`trace\` prints for ticket ${traced.ticket.number}, or is drawn twice` });
      continue;
    }
    drawn.add(event.id);
    findings.push(...eventFindings(event, step, answer, { packet, ranges: citable, graph, cwd }));
  }
  for (const step of traced.steps) {
    if (!drawn.has(step.id)) {
      findings.push({ rule: 'decision-trace/step-dropped', element: step.id, message: `the step "${step.id}", ${placeKey(step.place)}, is not an event of the page` });
    }
  }
  const texts = textsOf(candidate);
  if (!texts.includes(TIMES_NOTE)) {
    findings.push({ rule: 'decision-trace/times-note', message: `a card of the page must say, word for word: "${TIMES_NOTE}"` });
  }
  for (const message of traced.absent) {
    if (!texts.some((text) => text.includes(message))) {
      findings.push({ rule: 'decision-trace/absent', message: `the page must say, word for word: "${message}"` });
    }
  }
  findings.push(...cardFindings(candidate, traced));
  findings.push(...ambiguousNoteFindings(traced.graph?.ambiguous ?? 0, texts));
  return findings;
}
