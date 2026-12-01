// The graph rules of `check`, for any page that draws relations the packet
// cannot state: such a relation must be in the effort's graph, an inferred one
// must be marked, an ambiguous one must stay off the page and be counted on it,
// and a graph older than the effort's files is a warning.
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { relations, relationsBetween, strongest, within } from './graph.mjs';

/** How a native diagram marks an edge as inferred: its label begins with this word. */
export const INFERRED_LABEL = /^\s*inferred\b/i;
/** How an explainer marks an item as inferred: its text begins with this. */
export const INFERRED_ITEM = 'Inferred · ';
/** What an explainer's panel of inferred items opens with, word for word. */
export const INFERRED_NOTE = 'The graph inferred these relations; no file states them. Check each against its source before relying on it.';

/** The note a page carries for the ambiguous relations it left off, word for word. */
export const ambiguousNote = (count) => `Ambiguous relations left off this page: ${count}`;
const NOTE = /Ambiguous relations left off this page: (\d+)/g;

/** The fault for a relation by the most trusted tag the graph gives it, or null when it may be drawn as it is. */
export function relationFault(tag, markedInferred, what) {
  if (tag === null) return { rule: 'graph/relation-missing', message: `${what} is neither in the packet nor in the graph` };
  if (tag === 'AMBIGUOUS') {
    return { rule: 'graph/ambiguous-drawn', message: `${what} is ambiguous in the graph: leave it off the page and count it in the note` };
  }
  if (tag === 'INFERRED' && !markedInferred) {
    return { rule: 'graph/inferred-unmarked', message: `${what} is inferred in the graph and is not marked inferred on the page` };
  }
  if (tag === 'EXTRACTED' && markedInferred) {
    return { rule: 'graph/relation-missing', message: `${what} is marked inferred, and the graph read it directly: draw it as a plain relation` };
  }
  return null;
}

/**
 * The edges of a native diagram against the graph. `placesOf(node)` gives the
 * places a node cites; `stated(edge)` is true for an edge the packet states,
 * which the graph has no say on.
 */
export function graphEdgeFindings(candidate, graph, { placesOf, stated = () => false }) {
  const nodes = new Map(candidate.nodes.map((node) => [node.id, node]));
  const findings = [];
  for (const edge of candidate.edges ?? []) {
    if (stated(edge)) continue;
    const [from, to] = [nodes.get(edge.from), nodes.get(edge.to)];
    const between = from && to ? placesOf(from).flatMap((one) => placesOf(to).flatMap((other) => relationsBetween(graph, one, other))) : [];
    const marked = typeof edge.label === 'string' && INFERRED_LABEL.test(edge.label);
    const fault = relationFault(strongest(between), marked, `the edge from ${edge.from} to ${edge.to}`);
    if (fault) findings.push({ ...fault, element: edge.id });
  }
  return findings;
}

/**
 * How many ambiguous relations of the graph run between two different nodes of
 * a diagram that nothing stronger relates: those are the ones left off it.
 */
export function ambiguousBetweenNodes(candidate, graph, placesOf) {
  const holders = (graphNode) => candidate.nodes.filter((node) => placesOf(node).some((place) => within(graphNode, place)));
  const between = (one, other) => placesOf(one).flatMap((here) => placesOf(other).flatMap((there) => relationsBetween(graph, here, there)));
  return relations(graph).filter((link) => {
    if (link.tag !== 'AMBIGUOUS') return false;
    const [from, to] = [holders(link.from), holders(link.to)];
    return from.some((one) => to.some((other) => one !== other && strongest(between(one, other)) === 'AMBIGUOUS'));
  }).length;
}

/** The page must count the ambiguous relations it left off, in the fixed words, anywhere in its text. */
export function ambiguousNoteFindings(count, texts) {
  const stated = texts.flatMap((text) => [...text.matchAll(NOTE)].map((match) => Number(match[1])));
  const right = count > 0 ? stated.length > 0 && stated.every((number) => number === count) : stated.every((number) => number === 0);
  return right
    ? []
    : [
        {
          rule: 'graph/ambiguous-note',
          message:
            count > 0
              ? `the graph has ${count} ambiguous relation${count === 1 ? '' : 's'} here: the page must carry the note "${ambiguousNote(count)}"`
              : 'the graph has no ambiguous relation here, and the page counts some',
        },
      ];
}

/**
 * A graph built before a file it covers last changed may relate what is no
 * longer there. It covers the effort's files and the files its nodes name
 * outside the effort: the glossary and the ADRs.
 */
export function staleGraphWarnings(graphPath, packet, cwd, graph = null) {
  let built;
  try {
    built = statSync(resolve(cwd, graphPath)).mtimeMs;
  } catch {
    return [];
  }
  const covered = new Set([...(packet.files ?? []).map((file) => file.path), ...(graph?.files ?? [])]);
  const newer = [...covered]
    .filter((path) => {
      try {
        return statSync(resolve(cwd, path)).mtimeMs > built;
      } catch {
        return false; // a file that is not here cannot be newer
      }
    });
  if (newer.length === 0) return [];
  const named = newer.slice(0, 3).join(', ') + (newer.length > 3 ? ` and ${newer.length - 3} more` : '');
  return [
    {
      rule: 'graph/stale',
      message: `the graph was built before ${newer.length} file${newer.length === 1 ? '' : 's'} it covers last changed: ${named}`,
    },
  ];
}
