// What `check` needs to know about an Archify explainer candidate: its panels'
// elements, the sources each one cites, and whether those sources exist.
// An explainer cites through `[text](source:<id>)` in an element's text, and
// declares each source once, with its path and lines, in `sources`.
import { INFERRED_NOTE } from './check-graph.mjs';
import { within } from './graph.mjs';

const REFERENCE = /\(source:([A-Za-z][\w-]*)\)/g;

export const isExplainer = (candidate) => candidate?.diagram_type === 'explainer';

/** What is wrong with the shape of an explainer, in words, or null: the rules read panels, blocks, items and entries as lists. */
export function explainerShapeError(candidate) {
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!Array.isArray(candidate.panels) || !candidate.panels.every((panel) => isObject(panel) && typeof panel.id === 'string' && Array.isArray(panel.blocks))) {
    return 'every panel of an explainer is an object with an id and a list of blocks';
  }
  for (const block of candidate.panels.flatMap((panel) => panel.blocks)) {
    if (!isObject(block) || typeof block.type !== 'string') return 'every block of a panel is an object with a type';
    if (['list', 'steps'].includes(block.type) && !Array.isArray(block.items)) return `a ${block.type} block has a list of items`;
    if (block.type === 'facts' && !Array.isArray(block.entries)) return 'a facts block has a list of entries';
  }
  if (candidate.sources !== undefined && !Array.isArray(candidate.sources)) return 'the sources of an explainer are a list';
  return null;
}

/** The declared sources of an explainer by id, as places. */
export function sourcesById(candidate) {
  const sources = new Map();
  for (const source of candidate.sources ?? []) {
    if (typeof source?.id !== 'string' || typeof source.path !== 'string') continue;
    const [line, end_line] = Array.isArray(source.lines) ? source.lines : [null, null];
    sources.set(source.id, { id: source.id, path: source.path, line, end_line });
  }
  return sources;
}

/** The elements of a panel that state something: list items, paragraphs and steps. Facts and callouts are not. */
export function elementsOf(panel) {
  return (panel.blocks ?? []).flatMap((block) => {
    if (block?.type === 'list') return (block.items ?? []).filter((item) => typeof item === 'string');
    if (block?.type === 'prose') return typeof block.text === 'string' ? [block.text] : [];
    if (block?.type === 'steps') return (block.items ?? []).map((item) => `${item?.text ?? ''} ${item?.detail ?? ''}`);
    return [];
  });
}

/** The ids of the sources an element's text cites. */
export const citedIn = (text) => [...text.matchAll(REFERENCE)].map((match) => match[1]);

/** Every text of a candidate a reader sees as a note: card items of a diagram, and all the text of an explainer's panels. */
export function textsOf(candidate) {
  const texts = (Array.isArray(candidate.cards) ? candidate.cards : []).flatMap((card) => (Array.isArray(card?.items) ? card.items : []));
  for (const panel of candidate.panels ?? []) {
    for (const block of panel?.blocks ?? []) {
      texts.push(block?.text, ...(block?.items ?? []).map((item) => (typeof item === 'string' ? item : item?.detail)));
    }
  }
  return texts.filter((text) => typeof text === 'string');
}

/**
 * The structure every explainer scope page shares, so that nothing can be
 * stated where no rule reads it: the panels are the page's own, once each and
 * in order, and each holds only the kinds of block it takes. `panels` maps each
 * panel id, in the page's order, to those kinds; `facts` are the keys of a
 * facts block. The rules are named `<page>/panel` and `<page>/block`.
 */
export function panelStructureFindings(candidate, { page, title, panels, required, facts = [] }) {
  const findings = [];
  const order = Object.keys(panels);
  const ids = candidate.panels.map((panel) => panel.id);
  const seen = new Set();
  for (const id of ids) {
    if (!Object.hasOwn(panels, id)) findings.push({ rule: `${page}/panel`, element: id, message: `"${id}" is not a panel of the ${title}` });
    else if (seen.has(id)) findings.push({ rule: `${page}/panel`, element: id, message: `the page has more than one panel "${id}"` });
    seen.add(id);
  }
  for (const id of required) {
    if (!seen.has(id)) findings.push({ rule: `${page}/panel`, element: id, message: `the page has no panel "${id}"` });
  }
  const known = [...new Set(ids.filter((id) => Object.hasOwn(panels, id)))];
  if (known.join(' ') !== order.filter((id) => known.includes(id)).join(' ')) {
    findings.push({ rule: `${page}/panel`, message: `the panels must come in this order: ${order.join(', ')}` });
  }
  for (const panel of candidate.panels) {
    const at = (message) => findings.push({ rule: `${page}/block`, element: panel.id, message });
    const kinds = panels[panel.id] ?? [];
    for (const block of panel.blocks) {
      if (!kinds.includes(block.type)) {
        if (kinds.length > 0) at(`the panel "${panel.id}" takes ${kinds.join(' and ')} blocks, not "${block.type}"`);
      } else if (block.type === 'list' && block.items.some((item) => typeof item !== 'string')) {
        at(`every item of the panel "${panel.id}" must be plain text, so that it can be checked`);
      } else if (block.type === 'callout' && (block.text !== INFERRED_NOTE || block.title !== undefined)) {
        at(`the callout of the panel "${panel.id}" must read, with no title: "${INFERRED_NOTE}"`);
      } else if (block.type === 'facts' && block.entries.map((entry) => entry?.key).join('|') !== facts.join('|')) {
        at(`the facts of the panel "${panel.id}" are ${facts.join(' and ')}, once each and nothing else`);
      }
    }
    // a panel that takes the callout opens with it, once, and has one list
    if (kinds.includes('callout') && kinds.every((kind) => panel.blocks.some((block) => block.type === kind))) {
      if (panel.blocks.map((block) => block.type).join(' ') !== kinds.join(' ')) at(`the panel "${panel.id}" is one ${kinds.join(' block, then one ')} block`);
    } else if (kinds.includes('callout')) {
      at(`the panel "${panel.id}" opens with the callout "${INFERRED_NOTE}"`);
    }
  }
  return findings;
}

/**
 * The grounding of an explainer's sources: every declared source is lines the
 * packet holds, or a line where the graph has a node in a file outside the
 * effort; and every element of the panels named cites a declared source.
 */
export function explainerSourceFindings(candidate, { ranges, graph, panels }) {
  const findings = [];
  const sources = sourcesById(candidate);
  for (const source of sources.values()) {
    const { path, line, end_line } = source;
    const sound = Number.isInteger(line) && Number.isInteger(end_line) && line <= end_line;
    const inPacket = sound && (ranges.get(path) ?? []).some((range) => range.line <= line && end_line <= range.end_line);
    const inGraph = sound && !ranges.has(path) && graph !== null && graph.nodes.some((node) => within(node, source));
    if (!inPacket && !inGraph) {
      const reason = ranges.has(path) ? 'those lines are not in the packet' : 'neither the packet nor the graph has such a place';
      findings.push({ rule: 'source/not-in-packet', element: source.id, message: `the source "${source.id}" cites ${path}:${line}-${end_line}: ${reason}` });
    }
  }
  for (const panel of candidate.panels ?? []) {
    if (!panels.includes(panel.id)) continue;
    for (const text of elementsOf(panel)) {
      const cited = citedIn(text);
      if (cited.length === 0 || cited.some((id) => !sources.has(id))) {
        findings.push({
          rule: 'source/missing',
          element: panel.id,
          message: `an item of the panel "${panel.id}" cites no declared source: "${text.slice(0, 60)}"`,
        });
      }
    }
  }
  return findings;
}
