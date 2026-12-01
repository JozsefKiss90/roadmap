// The rules of the blast radius page: an explainer about one concept, held to
// what the helper's `blast` prints for it from the files, the packet and the
// graph. Panels have fixed ids, a fixed order and fixed kinds of block; a
// finding names the panel it is about.
import { blastRadius } from './blast.mjs';
import { elementsOf, panelStructureFindings, textsOf } from './check-explainer.mjs';
import { INFERRED_ITEM, ambiguousNoteFindings, relationFault } from './check-graph.mjs';
import { itemsOf, keyOfSource, whereIs } from './check-ticket-scope.mjs';
import { within } from './graph.mjs';
import { placeKey } from './ticket.mjs';

/** Every panel of the page in its order, with the kinds of block it takes. */
const PANELS = {
  concept: ['prose'],
  named: ['list'],
  direct: ['list'],
  indirect: ['list'],
  inferred: ['callout', 'list'],
  faults: ['list'],
  'drawn-from': ['list'],
};
/** The panels that list places, in the order of the page: what the files state, then the graph, closest first. */
const LISTS = ['named', 'direct', 'indirect', 'inferred'];
/** The panels in which every item must cite a declared source. */
export const CONTENT_PANELS = LISTS;
/** What the page says of the graph's tiers, word for word: related is not always dependent. */
export const DIRECTION_NOTE = 'The graph keeps no direction: a place it relates to the concept may depend on it, or the concept on the place.';
/** What the concept panel says, word for word, of a name the graph has no concept for. */
export const NOT_IN_GRAPH_NOTE = 'The graph names no such concept: the places listed are those whose text writes the name.';

/** The fault for a place cited in a panel that the helper does not list there. */
function strayFault(radius, graph, panel, source) {
  const key = keyOfSource(source);
  const home = LISTS.find((list) => radius[list].some((item) => placeKey(item.place) === key));
  const what = `the relation of "${radius.concept.label}" to ${key}`;
  if (home && home !== 'named' && panel !== 'named' && (home === 'inferred') !== (panel === 'inferred')) {
    return relationFault(home === 'inferred' ? 'INFERRED' : 'EXTRACTED', panel === 'inferred', what);
  }
  if (home) return { rule: 'blast-radius/wrong-panel', message: `${key} belongs in the "${home}" panel, not in "${panel}"` };
  if (panel === 'named') return { rule: 'blast-radius/not-named', message: `${key} does not write the name "${radius.concept.label}", by the helper's \`blast\`: cite a place it prints under \`named\`` };
  const ambiguous = graph.links.some((link) => !link.structural && link.tag === 'AMBIGUOUS' && (within(link.from, source) || within(link.to, source)));
  return ambiguous
    ? relationFault('AMBIGUOUS', false, what)
    : { rule: 'graph/relation-missing', message: `${what} is not one the helper's \`blast\` lists from the graph: cite a place it prints` };
}

function listFindings(candidate, radius, graph, panel) {
  const at = (finding) => ({ ...finding, element: panel });
  const wanted = radius[panel].map((item) => placeKey(item.place));
  const findings = [];
  const cited = [];
  for (const item of itemsOf(candidate, panel) ?? []) {
    if (panel === 'inferred' && !item.text.startsWith(INFERRED_ITEM)) {
      findings.push(at({ rule: 'graph/inferred-unmarked', message: `an item of the "inferred" panel must begin with "${INFERRED_ITEM}": "${item.text.slice(0, 60)}"` }));
    }
    if (item.refs.length > 1) {
      findings.push(at({ rule: 'blast-radius/one-place', message: `an item cites one place, its own: "${item.text.slice(0, 60)}"` }));
    }
    for (const source of item.sources) {
      const key = keyOfSource(source);
      if (!wanted.includes(key)) findings.push(at(strayFault(radius, graph, panel, source)));
      else if (cited.includes(key)) findings.push(at({ rule: 'blast-radius/item-added', message: `${key} has a second item in the "${panel}" panel: each place is listed once` }));
      else cited.push(key);
    }
  }
  for (const item of radius[panel]) {
    if (!cited.includes(placeKey(item.place))) {
      findings.push(at({ rule: 'blast-radius/item-dropped', message: `${whereIs(item.place)} belongs in the "${panel}" panel and is not cited there` }));
    }
  }
  if (cited.join('\n') !== wanted.filter((key) => cited.includes(key)).join('\n')) {
    findings.push(at({ rule: 'blast-radius/order', message: `the "${panel}" panel must list its places in the order \`blast\` prints them` }));
  }
  return findings;
}

function conceptFindings(candidate, radius) {
  const at = (message) => [{ rule: 'blast-radius/concept', element: 'concept', message }];
  const items = itemsOf(candidate, 'concept') ?? [];
  const cited = items.flatMap((item) => item.sources);
  if (radius.concept.place === null) {
    const said = items.some((item) => item.text.includes(NOT_IN_GRAPH_NOTE));
    return said && items.every((item) => item.refs.length === 0) ? [] : at(`the "concept" panel must say, word for word, "${NOT_IN_GRAPH_NOTE}", and cite no source`);
  }
  const home = placeKey(radius.concept.place);
  const sound = items.length > 0 && items.every((item) => item.refs.length > 0 && item.sources.length === item.refs.length) && cited.every((source) => keyOfSource(source) === home);
  return sound ? [] : at(`every paragraph of the "concept" panel must cite the place the concept stands in, ${whereIs(radius.concept.place)}, and no other`);
}

function faultsFindings(candidate, radius) {
  const panel = candidate.panels.find((entry) => entry.id === 'faults');
  const wanted = radius.faults.length > 0 ? `Faults (${radius.faults.length})` : null;
  const at = (message) => [{ rule: 'blast-radius/faults', element: 'faults', message }];
  if ((panel?.title ?? null) !== wanted) {
    return at(wanted ? `the packet has ${radius.faults.length} faults that name a ticket on this page: it needs a panel "faults" titled "${wanted}"` : 'no fault of the packet names a ticket on this page, and it has a faults panel');
  }
  const messages = radius.faults.map((fault) => fault.message).sort();
  if (panel && elementsOf(panel).slice().sort().join('\n') !== messages.join('\n')) {
    return at('the items of the "faults" panel must be the messages of the packet\'s faults for the tickets on this page, word for word, one each');
  }
  return [];
}

/**
 * The places of the radius in files the packet holds no lines of: `blast` read
 * them from those files, so the page may cite them.
 */
export function citablePlaces(packet, { graph, concept }) {
  const radius = blastRadius(packet, graph, concept);
  return [radius.concept, ...LISTS.flatMap((list) => radius[list])].map((item) => item.place).filter((place) => place !== null);
}

/** The rules of the blast radius page. `context` carries the graph and the concept's name. */
export function blastRadiusFindings(candidate, packet, { graph, concept }) {
  const radius = blastRadius(packet, graph, concept);
  const findings = [];
  const title = `Blast radius: ${radius.concept.label}`;
  if (candidate.meta?.title !== title) findings.push({ rule: 'blast-radius/title', message: `the page must be titled "${title}"` });
  findings.push(...panelStructureFindings(candidate, { page: 'blast-radius', title: 'blast radius page', panels: PANELS, required: ['concept', 'drawn-from'] }));
  findings.push(...conceptFindings(candidate, radius));
  for (const panel of LISTS) findings.push(...listFindings(candidate, radius, graph, panel));
  findings.push(...faultsFindings(candidate, radius));
  const texts = textsOf(candidate);
  const fromGraph = radius.direct.length + radius.indirect.length + radius.inferred.length > 0;
  if (fromGraph && !texts.includes(DIRECTION_NOTE)) {
    findings.push({ rule: 'blast-radius/direction-note', element: 'drawn-from', message: `the page lists places from the graph: its "drawn-from" panel must say, word for word, "${DIRECTION_NOTE}"` });
  }
  findings.push(...ambiguousNoteFindings(radius.ambiguous, texts));
  return findings;
}
