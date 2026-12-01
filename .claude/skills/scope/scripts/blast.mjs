// The blast radius of one concept, read off a scope packet, the files it
// covers and the effort's graph: first the places whose text writes the
// concept's name, which is a fact of the files, then the places the graph's
// concept layer relates to it, closest first. The blast radius page is drawn
// from this, and `check` holds the page to it.
//
//   node scope.mjs blast <packet.json> <graph.json> <concept>    (run from the repository root)
//
// Exit codes: 0 printed, 2 the request could not be answered, 3 the name
// matches several concepts (they are listed), 4 it matches none and no file
// writes it. All but 0 print an `error`.
import { linesWith, sameWord, wordsOf } from './drift.mjs';
import { Unanswerable, Undecided, byPlace, graphAt, holds, linesOfFile, packetAt, paragraphAt, passageAt, placeKey } from './ticket.mjs';

const USAGE = 'usage: scope.mjs blast <packet.json> <graph.json> <concept>';

/** A request `blast` answers with something other than a radius: several concepts, or none. */
export { Undecided as NoRadius };

/** How many relations away a place may be and still be on the page. */
const REACH = 2;
const KIND_ORDER = ['ticket', 'spec', 'wayfinding-map', 'adr', 'glossary', 'markdown', 'other'];

/** A name without a note in brackets. */
const plain = (text) => text.replace(/\s*\([^)]*\)/g, ' ');
const sameWords = (one, other) => one.length === other.length && one.every((word, index) => sameWord(word, other[index]));
const inARow = (words, wanted) => words.some((_, start) => wanted.every((word, offset) => words[start + offset] !== undefined && sameWord(words[start + offset], word)));

const candidateOf = (node) => ({ id: node.id, label: node.label, file: node.file, line: node.line });

/**
 * The concepts of the graph a name means. An id wins, then a label written
 * exactly as given, then a concept whose whole name it is (a note in brackets
 * does not count, nor do case, plural, `_` or `-`), then the concepts whose
 * name holds its words in a row.
 */
function conceptsNamed(graph, name) {
  const concepts = graph.nodes.filter((node) => node.concept);
  if (concepts.length === 0) throw new Unanswerable('the graph has no concepts layer: a blast radius needs the model pass (see graph.md)');
  const byId = concepts.filter((node) => node.id === name);
  if (byId.length > 0) return byId;
  const exact = concepts.filter((node) => node.label.toLowerCase() === name.toLowerCase().trim());
  if (exact.length > 0) return exact;
  const wanted = wordsOf(plain(name));
  if (wanted.length === 0) return [];
  const whole = concepts.filter((node) => sameWords(wordsOf(plain(node.label)), wanted));
  return whole.length > 0 ? whole : concepts.filter((node) => inARow(wordsOf(plain(node.label)), wanted));
}

/** The files the radius reads: the effort's markdown, and the files the graph covers outside it (the glossary, the ADRs). */
function coveredFiles(packet, graph) {
  const effort = (packet.files ?? []).filter((file) => Number.isInteger(file.lines)).map((file) => file.path);
  const outside = [...graph.files].filter((file) => !effort.includes(file) && /\.md$/i.test(file));
  return { effort, outside: outside.sort() };
}

function kindOf(packet, file) {
  const kind = (packet.files ?? []).find((entry) => entry.path === file)?.kind;
  if (kind) return KIND_ORDER.includes(kind) ? kind : 'other';
  if (file.startsWith('docs/adr/')) return 'adr';
  if (file === 'GLOSSARY.md') return 'glossary';
  return 'other';
}

/** The place a node of the graph stands in: its passage in an effort file, or its paragraph in a file outside the effort. */
const placeOfNode = (packet, graph, node) =>
  (packet.files ?? []).some((file) => file.path === node.file) ? passageAt(packet, node.file, node.line) : paragraphAt(graph, node.file, node.line);

const byKind = (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || byPlace(a, b);

/**
 * Every place whose text writes the name: a passage of an effort file, or a
 * paragraph of a file outside it. This is read from the files, not the graph.
 */
function placesNaming(packet, graph, words) {
  const { effort, outside } = coveredFiles(packet, graph);
  const places = new Map();
  const add = (place, line) => {
    const key = placeKey(place);
    if (!places.has(key)) places.set(key, { place, lines: [] });
    places.get(key).lines.push(line);
  };
  for (const file of effort) {
    const lines = linesOfFile(file);
    if (lines === null) throw new Unanswerable(`cannot read ${file}: run \`blast\` from the repository root, where the packet was read`);
    const numbered = lines.map((text, index) => ({ line: index + 1, words: wordsOf(text) }));
    for (const { line } of linesWith(numbered, words)) add(passageAt(packet, file, line), line);
  }
  for (const file of outside) {
    const numbered = (linesOfFile(file) ?? []).map((text, index) => ({ line: index + 1, words: wordsOf(text) }));
    for (const { line } of linesWith(numbered, words)) add(paragraphAt(graph, file, line), line);
  }
  return [...places.values()];
}

/** The concept layer as neighbours of each node: every relation the model pass added, within a file or across files. */
function neighbours(graph, tags) {
  const next = new Map();
  const add = (node, other, link) => next.set(node.id, [...(next.get(node.id) ?? []), { other, link }]);
  for (const link of graph.links) {
    if (link.structural || link.from.id === link.to.id || !tags.includes(link.tag)) continue;
    add(link.from, link.to, link);
    add(link.to, link.from, link);
  }
  return next;
}

/**
 * Every node within reach of the concept over relations of the tags given, with
 * its distance and the last relation of each shortest way there. A relation is
 * printed the way the graph stores it, never turned round to follow the walk.
 */
function reached(graph, concept, tags) {
  const next = neighbours(graph, tags);
  const found = new Map([[concept.id, { node: concept, distance: 0, via: [] }]]);
  let layer = [concept];
  for (let distance = 1; distance <= REACH; distance += 1) {
    const fresh = new Map();
    for (const from of layer) {
      for (const { other, link } of next.get(from.id) ?? []) {
        if (found.has(other.id)) continue;
        const entry = fresh.get(other.id) ?? { node: other, distance, via: [] };
        entry.via.push({ from: link.from.label, to: link.to.label, relation: link.relation, tag: link.tag, score: link.score });
        fresh.set(other.id, entry);
      }
    }
    for (const [id, entry] of fresh) found.set(id, entry);
    layer = [...fresh.values()].map((entry) => entry.node);
  }
  return found;
}

/** The places the graph relates to the concept, by the tier each belongs in. */
function graphTiers(packet, graph, concept, taken) {
  const read = reached(graph, concept, ['EXTRACTED']);
  const all = reached(graph, concept, ['EXTRACTED', 'INFERRED']);
  const places = new Map();
  for (const [id, entry] of all) {
    if (id === concept.id) continue;
    // a way read directly the whole length makes the place read directly, however short an inferred way is
    const best = read.get(id) ?? entry;
    const place = placeOfNode(packet, graph, entry.node);
    const key = placeKey(place);
    places.set(key, [...(places.get(key) ?? []), { ...best, place, inferred: !read.has(id) }]);
  }
  const items = [...places.values()]
    .filter((entries) => !taken.some((given) => holds(given, entries[0].place)))
    .map((entries) => {
      const direct = entries.filter((entry) => !entry.inferred);
      const pool = direct.length > 0 ? direct : entries;
      const distance = Math.min(...pool.map((entry) => entry.distance));
      const { place } = entries[0];
      const ticket = packet.tickets.find((entry) => entry.file === place.file)?.number;
      return {
        inferred: direct.length === 0,
        place,
        kind: kindOf(packet, place.file),
        ...(ticket ? { ticket } : {}),
        distance,
        via: pool.filter((entry) => entry.distance === distance).flatMap((entry) => entry.via),
      };
    });
  const closestFirst = (a, b) => a.distance - b.distance || byKind(a, b);
  const listed = (keep) => items.filter(keep).sort(closestFirst).map(({ inferred, ...item }) => item);
  // an ambiguous relation from a node the page can still extend from would have added a place to it
  const shown = [...taken, ...items.map((item) => item.place)];
  const canExtend = (node) => all.has(node.id) && all.get(node.id).distance < REACH;
  const adds = (node) => !all.has(node.id) && !shown.some((place) => holds(place, placeOfNode(packet, graph, node)));
  const ambiguous = graph.links.filter(
    (link) => !link.structural && link.tag === 'AMBIGUOUS' && ((canExtend(link.from) && adds(link.to)) || (canExtend(link.to) && adds(link.from))),
  ).length;
  return {
    direct: listed((item) => !item.inferred && item.distance === 1),
    indirect: listed((item) => !item.inferred && item.distance > 1),
    inferred: listed((item) => item.inferred),
    ambiguous,
  };
}

/** The blast radius of the concept a name means. `graph` is what `readGraph` returns. */
export function blastRadius(packet, graph, name) {
  const matches = conceptsNamed(graph, name);
  if (matches.length > 1) {
    const candidates = matches.map(candidateOf).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    throw new Undecided(`"${name}" matches ${matches.length} concepts: name one by its id`, 3, { candidates });
  }
  const concept = matches[0] ?? null;
  const words = wordsOf(plain(concept ? concept.label : name));
  const naming = placesNaming(packet, graph, words);
  if (concept === null && naming.length === 0) {
    throw new Undecided(
      `no concept of the graph matches "${name}", and no file the graph covers writes it; that does not mean nothing depends on it, only that nothing here names it`,
      4,
    );
  }
  const home = concept ? placeOfNode(packet, graph, concept) : null;
  const named = naming
    .filter((entry) => home === null || placeKey(entry.place) !== placeKey(home)) // the concept's own place is on the page already
    .map(({ place, lines }) => {
      const ticket = packet.tickets.find((entry) => entry.file === place.file)?.number;
      return { place, kind: kindOf(packet, place.file), ...(ticket ? { ticket } : {}), lines };
    })
    .sort(byKind);
  const taken = [...(home ? [home] : []), ...named.map((item) => item.place)];
  const tiers = concept ? graphTiers(packet, graph, concept, taken) : { direct: [], indirect: [], inferred: [], ambiguous: 0 };
  const numbers = new Set([...named, ...tiers.direct, ...tiers.indirect, ...tiers.inferred].flatMap((item) => (item.ticket ? [item.ticket] : [])));
  return {
    effort: packet.effort,
    commit: packet.commit,
    dirty: packet.dirty,
    concept: concept
      ? { id: concept.id, label: concept.label, in_graph: true, place: home }
      : { id: null, label: name.trim(), in_graph: false, place: null },
    named,
    ...tiers,
    faults: (packet.faults ?? []).filter((fault) => (fault.tickets ?? []).some((number) => numbers.has(number))),
  };
}

/** Runs `blast` on its arguments and returns what to print and the exit code. */
export function blast(args) {
  try {
    if (args.length !== 3 || args.some((arg) => arg.startsWith('--'))) throw new Unanswerable(USAGE);
    const [packetPath, graphPath, name] = args;
    return { output: blastRadius(packetAt(packetPath), graphAt(graphPath), name), exitCode: 0 };
  } catch (error) {
    if (error instanceof Undecided) return { output: { error: error.message, ...error.detail }, exitCode: error.exitCode };
    if (!(error instanceof Unanswerable)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}
