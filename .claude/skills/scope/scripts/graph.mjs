// Reading a Graphify graph file for the scope helper: which nodes sit in a
// cited file and line range, and what the graph says relates two sets of them.
// Graphify is never run here; the file it wrote is read as plain JSON.

/** How far a relation can be trusted, weakest last. */
const TAGS = ['EXTRACTED', 'INFERRED', 'AMBIGUOUS'];

const lineOf = (node) => Number(/^L(\d+)/.exec(node.source_location ?? '')?.[1] ?? 1);

/** A graph file's nodes and links in the shape the rules ask about, or null when it is not a graph. */
export function readGraph(json) {
  if (!Array.isArray(json?.nodes) || !Array.isArray(json?.links)) return null;
  const nodes = new Map();
  for (const node of json.nodes) {
    if (typeof node?.id !== 'string' || typeof node.source_file !== 'string') continue;
    nodes.set(node.id, {
      id: node.id,
      label: String(node.label ?? node.id),
      file: node.source_file,
      line: lineOf(node),
      heading: node.node_kind === 'heading',
      // the model pass names concepts; the structure layer has files and headings only
      concept: node._origin === 'semantic',
    });
  }
  const links = [];
  for (const link of json.links) {
    const [from, to] = [nodes.get(link?.source), nodes.get(link?.target)];
    if (!from || !to || !TAGS.includes(link.confidence)) continue;
    links.push({
      from,
      to,
      relation: String(link.relation ?? ''),
      tag: link.confidence,
      score: typeof link.confidence_score === 'number' ? link.confidence_score : null,
      // the structure layer repeats what the files state: headings and markdown links
      structural: link._origin !== 'semantic',
    });
  }
  return { nodes: [...nodes.values()], links, files: new Set([...nodes.values()].map((node) => node.file)) };
}

/** The links the model pass added between two different files: the relations a packet cannot state. */
export const relations = (graph) => graph.links.filter((link) => !link.structural && link.from.file !== link.to.file);

/** The most trusted tag among some links, or null when there are none. */
export const strongest = (links) => TAGS.find((tag) => links.some((link) => link.tag === tag)) ?? null;

/** Whether a node of the graph sits in a cited place: a file, and a line range unless the whole file is meant. */
export const within = (node, { path, line, end_line, whole = false }) =>
  node.file === path && (whole || (line <= node.line && node.line <= end_line));

/** The relations between a node in one place and a node in the other, in either direction. */
export function relationsBetween(graph, one, other) {
  return relations(graph).filter(
    (link) => (within(link.from, one) && within(link.to, other)) || (within(link.from, other) && within(link.to, one)),
  );
}
